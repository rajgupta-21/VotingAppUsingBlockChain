import { Router } from "express";
import { login, logout, me, refresh, register } from "../controllers/authController";
import { authenticate, rateLimit } from "../middleware/auth";

export const authRouter = Router();

// Strict rate limits on auth endpoints
authRouter.post("/register",  register);
authRouter.post("/login",    rateLimit(10, 900),  login);
authRouter.post("/refresh",  rateLimit(20, 900),  refresh);
authRouter.post("/logout",   authenticate,         logout);
authRouter.get ("/me",       authenticate,         me);
