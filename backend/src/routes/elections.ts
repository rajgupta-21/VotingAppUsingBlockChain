import { Router } from "express";
import {
  createElection,
  getElection,
  getResults,
  listElections,
  registerVoters,
  updateElectionStatus,
} from "../controllers/electionController";
import { authenticate, rateLimit, requireRole } from "../middleware/auth";

export const electionRouter = Router();

electionRouter.get("/", rateLimit(60, 60), listElections);
electionRouter.get("/:id/results", rateLimit(30, 60), getResults);
electionRouter.get("/:id", rateLimit(60, 60), getElection);

electionRouter.post(
  "/",
  authenticate,
  requireRole("ADMIN", "ORGANIZER"),
  createElection,
);

electionRouter.patch(
  "/:id/status",
  rateLimit(20, 3600),
  authenticate,
  requireRole("ADMIN", "ORGANIZER"),
  updateElectionStatus,
);

electionRouter.post(
  "/:id/voters",
  rateLimit(10, 3600),
  authenticate,
  requireRole("ADMIN", "ORGANIZER"),
  registerVoters,
);
