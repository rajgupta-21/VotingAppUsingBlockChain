import jwt from "jsonwebtoken";

const SECRET    = process.env.JWT_SECRET ?? "change-me-in-production";
const REFRESH   = process.env.JWT_REFRESH_SECRET ?? "change-refresh-me";
const ACCESS_EXP  = "15m";
const REFRESH_EXP = "7d";

export interface JwtPayload {
  sub:   string; // userId
  email: string;
  role:  string;
}

export function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, SECRET, { expiresIn: ACCESS_EXP });
}

export function signRefreshToken(payload: JwtPayload): string {
  return jwt.sign(payload, REFRESH, { expiresIn: REFRESH_EXP });
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, SECRET) as JwtPayload;
}

export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, REFRESH) as JwtPayload;
}
