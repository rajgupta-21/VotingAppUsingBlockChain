import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { blockchainService } from "../services/blockchain";
import { db } from "../services/database";
import { cacheDelete, cacheDeletePattern, cacheGet, cacheSet } from "../services/redis";
import { ApiError } from "../utils/ApiError";

// ── Schemas ──────────────────────────────────────────────────────────────────

const CreateElectionSchema = z.object({
  title:           z.string().min(3).max(200),
  description:     z.string().min(10).max(5000),
  startTime:       z.string().datetime(),
  endTime:         z.string().datetime(),
  allowDelegation: z.boolean().default(false),
  isRestricted:    z.boolean().default(false),
  candidates:      z
    .array(
      z.object({
        name:        z.string().min(1).max(200),
        description: z.string().max(2000).default(""),
        imageHash:   z.string().max(200).default(""),
      })
    )
    .min(2)
    .max(50),
});

const UpdateStatusSchema = z.object({
  action: z.enum(["activate", "close", "cancel"]),
});

const RegisterVotersSchema = z.object({
  walletAddresses: z.array(z.string().regex(/^0x[a-fA-F0-9]{40}$/)).min(1).max(500),
});

const PaginationSchema = z.object({
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(["PENDING", "ACTIVE", "CLOSED", "CANCELLED"]).optional(),
  search: z.string().max(200).optional(),
});

// ── List elections ────────────────────────────────────────────────────────────

export async function listElections(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, status, search } = PaginationSchema.parse(req.query);
    const skip = (page - 1) * limit;

    const cacheKey = `elections:list:${page}:${limit}:${status ?? "all"}:${search ?? ""}`;
    const cached = await cacheGet<unknown>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const where = {
      ...(status ? { status } : {}),
      ...(search
        ? { OR: [{ title: { contains: search } }, { description: { contains: search } }] }
        : {}),
    };

    const [elections, total] = await Promise.all([
      db.election.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          candidates: {
            select: { id: true, name: true, imageUrl: true, voteCount: true },
          },
        },
      }),
      db.election.count({ where }),
    ]);

    const payload = {
      data:       elections,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };

    await cacheSet(cacheKey, payload, 30);
    res.json({ success: true, data: payload });
  } catch (err) {
    next(err);
  }
}

// ── Get single election ───────────────────────────────────────────────────────

export async function getElection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const cacheKey = `elections:${id}`;

    const cached = await cacheGet<unknown>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const election = await db.election.findUnique({
      where:   { id },
      include: {
        candidates: {
          orderBy: { voteCount: "desc" },
          select: {
            id: true, name: true, description: true,
            imageUrl: true, imageHash: true, voteCount: true, contractId: true,
          },
        },
      },
    });

    if (!election) throw ApiError.notFound("Election not found");

    await cacheSet(cacheKey, election, 15);
    res.json({ success: true, data: election });
  } catch (err) {
    next(err);
  }
}

// ── Create election ───────────────────────────────────────────────────────────

export async function createElection(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body      = CreateElectionSchema.parse(req.body);
    const userId    = req.user!.sub;
    const startTime = new Date(body.startTime);
    const endTime   = new Date(body.endTime);

    if (startTime >= endTime) throw ApiError.badRequest("endTime must be after startTime");
    if (startTime < new Date()) throw ApiError.badRequest("startTime must be in the future");

    // Submit to blockchain
    console.log(`[Controller] Creating election: ${body.title}`);
    const tx = await blockchainService.contract.createElection(
      body.title,
      body.description,
      Math.floor(startTime.getTime() / 1000),
      Math.floor(endTime.getTime()   / 1000),
      body.allowDelegation,
      body.isRestricted
    );
    console.log(`[Controller] Election tx hash: ${tx.hash}`);
    const receipt = await tx.wait(1);
    console.log(`[Controller] Election tx confirmed in block: ${receipt.blockNumber}`);

    // Parse ElectionCreated event to get on-chain ID
    const iface = blockchainService.contract.interface;
    let contractElectionId = 0n;
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (parsed?.name === "ElectionCreated") {
          contractElectionId = parsed.args[0] as bigint;
          break;
        }
      } catch { /* not our event */ }
    }

    // 4. Persist Election to DB
    const electionId = `${Date.now()}-${userId.slice(0, 8)}`;
    const election = await db.election.create({
      data: {
        id:             electionId,
        contractId:     Number(contractElectionId),
        title:          body.title,
        description:    body.description,
        startTime,
        endTime,
        allowDelegation: body.allowDelegation,
        isRestricted:    body.isRestricted,
        status:          "PENDING",
        creatorId:       userId,
        txHash:          receipt.hash,
      },
    });

    // 5. Add candidates on-chain and record in DB
    console.log(`[Controller] Adding ${body.candidates.length} candidates...`);
    for (const c of body.candidates) {
      const cTx = await blockchainService.contract.addCandidate(
        contractElectionId, c.name, c.description, c.imageHash
      );
      const cReceipt = await cTx.wait(1);

      let candidateContractId = 0n;
      for (const log of cReceipt.logs) {
        try {
          const parsed = iface.parseLog(log);
          if (parsed?.name === "CandidateAdded") {
            candidateContractId = parsed.args[1] as bigint;
            break;
          }
        } catch { /* ignored */ }
      }

      await db.candidate.create({
        data: {
          electionId:  election.id,
          contractId:  Number(candidateContractId),
          name:        c.name,
          description: c.description,
          imageHash:   c.imageHash || null,
        },
      });
    }

    await cacheDeletePattern("elections:list:*");

    res.status(201).json({ success: true, data: election });
  } catch (err) {
    next(err);
  }
}

// ── Update election status ────────────────────────────────────────────────────

export async function updateElectionStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id }     = req.params;
    const { action } = UpdateStatusSchema.parse(req.body);
    const userId     = req.user!.sub;

    const election = await db.election.findUnique({ where: { id } });
    if (!election) throw ApiError.notFound("Election not found");
    if (election.creatorId !== userId && req.user!.role !== "ADMIN")
      throw ApiError.forbidden("Not the election creator");

    let tx;
    let newStatus: "ACTIVE" | "CLOSED" | "CANCELLED";

    if (action === "activate") {
      tx = await blockchainService.contract.activateElection(BigInt(election.contractId));
      newStatus = "ACTIVE";
    } else if (action === "close") {
      tx = await blockchainService.contract.closeElection(BigInt(election.contractId));
      newStatus = "CLOSED";
    } else {
      tx = await blockchainService.contract.cancelElection(BigInt(election.contractId));
      newStatus = "CANCELLED";
    }

    await tx.wait(1);

    const updated = await db.election.update({
      where: { id },
      data:  { status: newStatus },
    });

    await cacheDelete(`elections:${id}`);
    await cacheDeletePattern("elections:list:*");

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

// ── Register voters ────────────────────────────────────────────────────────────

export async function registerVoters(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id }              = req.params;
    const { walletAddresses } = RegisterVotersSchema.parse(req.body);

    const election = await db.election.findUnique({ where: { id } });
    if (!election) throw ApiError.notFound("Election not found");
    if (election.creatorId !== req.user!.sub && req.user!.role !== "ADMIN")
      throw ApiError.forbidden("Not the election creator");
    if (!election.isRestricted) throw ApiError.badRequest("Election is open (not restricted)");

    const tx = await blockchainService.contract.registerVoters(
      BigInt(election.contractId),
      walletAddresses
    );
    await tx.wait(1);

    res.json({ success: true, data: { registered: walletAddresses.length } });
  } catch (err) {
    next(err);
  }
}

// ── Election results ───────────────────────────────────────────────────────────

export async function getResults(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id }   = req.params;
    const cacheKey = `elections:${id}:results`;

    const cached = await cacheGet<unknown>(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const election = await db.election.findUnique({
      where:   { id },
      include: {
        candidates: {
          orderBy: { voteCount: "desc" },
          select:  { id: true, name: true, imageUrl: true, voteCount: true },
        },
      },
    });

    if (!election) throw ApiError.notFound("Election not found");
    if (election.status !== "CLOSED") throw ApiError.badRequest("Results only available after election closes");

    // Cross-verify with blockchain
    const [winnerId, winnerVotes] = await blockchainService.readContract.getWinner(
      BigInt(election.contractId)
    );

    const result = {
      election: { id: election.id, title: election.title, totalVotes: election.totalVotes },
      candidates: election.candidates,
      winner: {
        contractId: Number(winnerId),
        votes:      Number(winnerVotes),
        candidate:  election.candidates.find((c) => c.id.includes("")) ?? null,
      },
    };

    // Cache results indefinitely after election closes
    await cacheSet(cacheKey, result, 3600);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
