import { Request, Response, NextFunction } from "express";
import { verifyAccessToken, JwtPayload } from "../utils/jwt";
import { rateLimitCheck } from "../services/redis";
import { ApiError } from "../utils/ApiError";

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

// ── JWT authentication ───────────────────────────────────────────────────────

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(ApiError.unauthorized("Missing token"));
  }

  try {
    const token = header.slice(7);
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(ApiError.unauthorized("Invalid or expired token"));
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(ApiError.forbidden("Insufficient privileges"));
    }
    next();
  };
}

// ── Redis sliding-window rate limiter ────────────────────────────────────────

export function rateLimit(limit: number, windowSec: number) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const identifier = req.user?.sub ?? req.ip ?? "anon";
    const key        = `rl:${req.path}:${identifier}`;

    try {
      const remaining = await rateLimitCheck(key, limit, windowSec);
      res.setHeader("X-RateLimit-Limit",     limit);
      res.setHeader("X-RateLimit-Remaining", remaining);
      res.setHeader("X-RateLimit-Window",    windowSec);

      if (remaining === 0) {
        res.setHeader("Retry-After", windowSec);
        return next(ApiError.tooManyRequests(`Rate limit: ${limit} req/${windowSec}s`));
      }
      next();
    } catch (err) {
      // Redis failure → fail open (don't block legitimate traffic)
      console.error("[RateLimit] Redis error:", err);
      next();
    }
  };
}
