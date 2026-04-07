import { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { db } from "../services/database";
import { redis } from "../services/redis";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { ApiError } from "../utils/ApiError";

// ── Schemas ──────────────────────────────────────────────────────────────────

const RegisterSchema = z.object({
  email:         z.string().email(),
  password:      z.string().min(8).max(72),
  displayName:   z.string().min(2).max(80).optional(),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional(),
});

const LoginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function tokenHash(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// ── Controllers ──────────────────────────────────────────────────────────────

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = RegisterSchema.parse(req.body);

    const existing = await db.user.findUnique({ where: { email: body.email } });
    if (existing) throw ApiError.conflict("Email already registered");

    if (body.walletAddress) {
      const walletTaken = await db.user.findUnique({ where: { walletAddress: body.walletAddress } });
      if (walletTaken) throw ApiError.conflict("Wallet already linked to another account");
    }

    const passwordHash = await bcrypt.hash(body.password, 12);

    const user = await db.user.create({
      data: {
        email:         body.email,
        passwordHash,
        displayName:   body.displayName ?? null,
        walletAddress: body.walletAddress ?? null,
      },
      select: { id: true, email: true, displayName: true, role: true, createdAt: true },
    });

    res.status(201).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = LoginSchema.parse(req.body);

    const user = await db.user.findUnique({ where: { email } });
    if (!user) throw ApiError.unauthorized("Invalid credentials");

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw ApiError.unauthorized("Invalid credentials");

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken  = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.session.create({
      data: {
        userId:    user.id,
        tokenHash: tokenHash(refreshToken),
        expiresAt,
        ipAddress: req.ip ?? null,
        userAgent: req.headers["user-agent"] ?? null,
      },
    });

    await db.auditLog.create({
      data: { userId: user.id, action: "LOGIN", ipAddress: req.ip ?? null },
    });

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id:          user.id,
          email:       user.email,
          displayName: user.displayName,
          role:        user.role,
          walletAddress: user.walletAddress,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { refreshToken } = RefreshSchema.parse(req.body);

    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw ApiError.unauthorized("Invalid refresh token");
    }

    const hash    = tokenHash(refreshToken);
    const session = await db.session.findUnique({ where: { tokenHash: hash } });

    if (!session || session.expiresAt < new Date()) {
      throw ApiError.unauthorized("Session expired");
    }

    // Rotate refresh token
    const newPayload      = { sub: payload.sub, email: payload.email, role: payload.role };
    const newAccessToken  = signAccessToken(newPayload);
    const newRefreshToken = signRefreshToken(newPayload);

    await db.session.update({
      where: { id: session.id },
      data:  {
        tokenHash: tokenHash(newRefreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.json({ success: true, data: { accessToken: newAccessToken, refreshToken: newRefreshToken } });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { refreshToken } = RefreshSchema.parse(req.body);
    const hash = tokenHash(refreshToken);
    await db.session.deleteMany({ where: { tokenHash: hash } });

    // Blacklist access token in Redis for remaining TTL (15 min)
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      const accessToken = header.slice(7);
      await redis.setex(`blacklist:${tokenHash(accessToken)}`, 900, "1");
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await db.user.findUnique({
      where:  { id: req.user!.sub },
      select: { id: true, email: true, displayName: true, role: true, walletAddress: true, avatarUrl: true, createdAt: true },
    });
    if (!user) throw ApiError.notFound("User not found");
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}
