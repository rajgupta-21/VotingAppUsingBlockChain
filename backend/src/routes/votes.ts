import { Router } from "express";
import {
  castVote,
  checkVoteStatus,
  delegateVote,
} from "../controllers/voteController";
import { authenticate, rateLimit } from "../middleware/auth";

export const voteRouter = Router();

voteRouter.post("/cast", rateLimit(5, 86400), authenticate, castVote);
voteRouter.post("/delegate", rateLimit(5, 86400), authenticate, delegateVote);
voteRouter.get(
  "/status/:electionId",
  rateLimit(30, 60),
  authenticate,
  checkVoteStatus,
);
