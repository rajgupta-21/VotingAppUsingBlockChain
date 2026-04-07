import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { db } from "../services/database";
import { ApiError } from "../utils/ApiError";

const CreateRequestSchema = z.object({
  reason: z.string().min(10).max(1000).optional(),
});

const UpdateRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

export async function createAdminRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { reason } = CreateRequestSchema.parse(req.body);

    // Check for existing pending request
    const existing = await db.adminRequest.findFirst({
      where: { userId, status: "PENDING" },
    });

    if (existing) {
      throw ApiError.badRequest("You already have a pending admin request.");
    }

    const request = await db.adminRequest.create({
      data: {
        userId,
        reason: reason ?? null,
      },
    });

    res.status(201).json({ success: true, data: request });
  } catch (err) {
    next(err);
  }
}

export async function listAdminRequests(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requests = await db.adminRequest.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, data: requests });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const { status } = UpdateRequestSchema.parse(req.body);

    const request = await db.adminRequest.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!request) throw ApiError.notFound("Request not found");
    if (request.status !== "PENDING") throw ApiError.badRequest("Request already processed");

    const updated = await db.$transaction(async (tx) => {
      const updatedReq = await tx.adminRequest.update({
        where: { id },
        data: { status },
      });

      if (status === "APPROVED") {
        await tx.user.update({
          where: { id: request.userId },
          data: { role: "ADMIN" },
        });

        await tx.auditLog.create({
          data: {
            userId: request.userId,
            action: "PROMOTED_TO_ADMIN",
            metadata: { approvedBy: req.user!.sub, requestId: id },
          },
        });
      }

      return updatedReq;
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}
