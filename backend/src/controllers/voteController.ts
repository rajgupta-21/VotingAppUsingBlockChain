import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { db } from "../services/database";
import { blockchainService } from "../services/blockchain";
import { cacheDelete, cacheDeletePattern, cacheGet, cacheSet } from "../services/redis";
import { ApiError } from "../utils/ApiError";

// ── Schemas ──────────────────────────────────────────────────────────────────

const CastVoteSchema = z.object({
  electionId:  z.string().min(1),
  candidateId: z.string().min(1),
  txHash:      z.string().regex(/^0x[a-fA-F0-9]{64}$/, "Invalid tx hash"),
});

const DelegateSchema = z.object({
  electionId: z.string().min(1),
  toAddress:  z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid wallet address"),
  txHash:     z.string().regex(/^0x[a-fA-F0-9]{64}$/, "Invalid tx hash"),
});

// ── Cast vote (confirm on-chain tx) ──────────────────────────────────────────
// The frontend sends the signed tx hash after the user confirms via MetaMask.
// We verify the tx on-chain before recording the vote in MySQL.

export async function castVote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { electionId, candidateId, txHash } = CastVoteSchema.parse(req.body);
    const userId = req.user!.sub;

    const [election, candidate, user] = await Promise.all([
      db.election.findUnique({ where: { id: electionId } }),
      db.candidate.findUnique({ where: { id: candidateId } }),
      db.user.findUnique({ where: { id: userId }, select: { walletAddress: true } }),
    ]);

    if (!election)  throw ApiError.notFound("Election not found");
    if (!candidate) throw ApiError.notFound("Candidate not found");
    if (candidate.electionId !== electionId) throw ApiError.badRequest("Candidate not in this election");
    if (election.status !== "ACTIVE") throw ApiError.badRequest("Election is not active");
    if (!user?.walletAddress) throw ApiError.badRequest("Link a wallet address before voting");

    // Verify tx on chain
    const receipt = await blockchainService.getTxReceipt(txHash);
    if (!receipt || receipt.status !== 1) throw ApiError.badRequest("Transaction failed or not found");

    // Parse VoteCast event to confirm voter & candidate match
    const iface = blockchainService.contract.interface;
    let verified = false;
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (
          parsed?.name === "VoteCast" &&
          Number(parsed.args[0]) === election.contractId &&
          Number(parsed.args[1]) === candidate.contractId &&
          (parsed.args[2] as string).toLowerCase() === user.walletAddress.toLowerCase()
        ) {
          verified = true;
          break;
        }
      } catch { /* not our event */ }
    }

    if (!verified) throw ApiError.badRequest("Transaction does not match vote parameters");

    // Persist in DB
    await db.$transaction([
      db.candidate.update({
        where: { id: candidateId },
        data:  { voteCount: { increment: 1 } },
      }),
      db.election.update({
        where: { id: electionId },
        data:  { totalVotes: { increment: 1 } },
      }),
      db.auditLog.create({
        data: {
          userId,
          electionId,
          action:   "VOTE_CAST",
          txHash,
          metadata: { candidateId, walletAddress: user.walletAddress },
          ipAddress: req.ip ?? null,
        },
      }),
    ]);

    await Promise.all([
      cacheDelete(`elections:${electionId}`),
      cacheDeletePattern("elections:list:*"),
    ]);

    res.json({ success: true, data: { txHash, electionId, candidateId } });
  } catch (err) {
    next(err);
  }
}

// ── Delegate vote ─────────────────────────────────────────────────────────────

export async function delegateVote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { electionId, toAddress, txHash } = DelegateSchema.parse(req.body);
    const userId = req.user!.sub;

    const election = await db.election.findUnique({ where: { id: electionId } });
    if (!election)              throw ApiError.notFound("Election not found");
    if (!election.allowDelegation) throw ApiError.badRequest("Delegation disabled for this election");
    if (election.status !== "ACTIVE") throw ApiError.badRequest("Election is not active");

    const receipt = await blockchainService.getTxReceipt(txHash);
    if (!receipt || receipt.status !== 1) throw ApiError.badRequest("Transaction failed or not found");

    await db.auditLog.create({
      data: {
        userId,
        electionId,
        action:    "VOTE_DELEGATED",
        txHash,
        metadata:  { toAddress },
        ipAddress: req.ip ?? null,
      },
    });

    res.json({ success: true, data: { txHash, delegatedTo: toAddress } });
  } catch (err) {
    next(err);
  }
}

// ── Check if user voted ───────────────────────────────────────────────────────

export async function checkVoteStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { electionId } = req.params;
    const userId         = req.user!.sub;

    const cacheKey = `vote:status:${electionId}:${userId}`;
    const cached   = await cacheGet<unknown>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const user = await db.user.findUnique({
      where:  { id: userId },
      select: { walletAddress: true },
    });

    let hasVoted = false;
    let onChainChoice: number | null = null;

    if (user?.walletAddress) {
      const election = await db.election.findUnique({ where: { id: electionId } });
      if (election) {
        hasVoted = await blockchainService.readContract.hasVoted(
          BigInt(election.contractId),
          user.walletAddress
        );
        if (hasVoted) {
          onChainChoice = Number(
            await blockchainService.readContract.voterChoice(
              BigInt(election.contractId),
              user.walletAddress
            )
          );
        }
      }
    }

    const data = { hasVoted, onChainChoice, walletLinked: !!user?.walletAddress };
    await cacheSet(cacheKey, data, 60);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
