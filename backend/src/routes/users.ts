import { Router } from "express";
import {
  createAdminRequest,
  listAdminRequests,
  updateAdminRequest,
} from "../controllers/adminRequestController";
import {
  getMyVoteHistory,
  getProfile,
  updateProfile,
} from "../controllers/userController";
import { authenticate, rateLimit, requireRole } from "../middleware/auth";

export const userRouter = Router();

userRouter.get(
  "/me/vote-history",
  rateLimit(20, 60),
  authenticate,
  getMyVoteHistory,
);
userRouter.get("/:id", rateLimit(30, 60), authenticate, getProfile);
userRouter.patch("/:id", rateLimit(10, 60), authenticate, updateProfile);

// ── Admin Promotion Requests ──────────────────────────────────────────────────
userRouter.post(
  "/admin-request",
  rateLimit(5, 86400), // Max 5 requests per day
  authenticate,
  createAdminRequest
);

userRouter.get(
  "/admin-requests/list",
  rateLimit(60, 60),
  authenticate,
  requireRole("ADMIN"),
  listAdminRequests
);

userRouter.patch(
  "/admin-requests/:id",
  rateLimit(60, 60),
  authenticate,
  requireRole("ADMIN"),
  updateAdminRequest
);
