import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { db } from "../services/database";
import { ApiError } from "../utils/ApiError";

const UpdateProfileSchema = z.object({
  displayName:   z.string().min(2).max(80).optional(),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional().nullable(),
});

export async function getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await db.user.findUnique({
      where:  { id: req.params.id },
      select: {
        id: true, email: true, displayName: true, role: true,
        walletAddress: true, avatarUrl: true, createdAt: true,
        _count: { select: { auditLogs: { where: { action: "VOTE_CAST" } } } },
      },
    });
    if (!user) throw ApiError.notFound("User not found");

    // Only allow viewing own profile unless admin
    if (req.user!.sub !== user.id && req.user!.role !== "ADMIN")
      throw ApiError.forbidden("Cannot view other profiles");

    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id }   = req.params;
    const body     = UpdateProfileSchema.parse(req.body);

    if (req.user!.sub !== id) throw ApiError.forbidden("Cannot update another user");

    if (body.walletAddress) {
      const taken = await db.user.findFirst({
        where: { walletAddress: body.walletAddress, NOT: { id } },
      });
      if (taken) throw ApiError.conflict("Wallet address already in use");
    }

    const updated = await db.user.update({
      where:  { id },
      data:   body,
      select: { id: true, email: true, displayName: true, walletAddress: true, role: true },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function getMyVoteHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const logs = await db.auditLog.findMany({
      where:   { userId: req.user!.sub, action: "VOTE_CAST" },
      orderBy: { createdAt: "desc" },
      take:    50,
      select: {
        id: true, electionId: true, txHash: true, metadata: true, createdAt: true,
        election: { select: { title: true, status: true } },
      },
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
}
