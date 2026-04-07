import express, { Express, Request, Response, NextFunction } from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import morgan from "morgan";

import { authRouter }     from "./routes/auth";
import { electionRouter } from "./routes/elections";
import { voteRouter }     from "./routes/votes";
import { userRouter }     from "./routes/users";
import { errorHandler }   from "./middleware/errorHandler";
import { ApiError }       from "./utils/ApiError";

export function createApp(): Express {
  const app = express();

  // ── Security & parsing ──────────────────────────
  app.use(helmet());
  app.use(
    cors({
      origin:      process.env.FRONTEND_URL?.split(",") ?? "*",
      credentials: true,
      methods:     ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    })
  );
  app.use(compression());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: false, limit: "2mb" }));

  if (process.env.NODE_ENV !== "test") {
    app.use(morgan("combined"));
  }

  // ── Health ───────────────────────────────────────
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // ── Routes ───────────────────────────────────────
  app.use("/api/v1/auth",      authRouter);
  app.use("/api/v1/elections", electionRouter);
  app.use("/api/v1/votes",     voteRouter);
  app.use("/api/v1/users",     userRouter);

  // ── 404 ──────────────────────────────────────────
  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new ApiError(404, "Route not found"));
  });

  // ── Global error handler ─────────────────────────
  app.use(errorHandler);

  return app;
}
