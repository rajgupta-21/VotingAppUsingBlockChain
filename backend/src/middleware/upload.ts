import { Request, Response, NextFunction } from "express";
import sharp from "sharp";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { ApiError } from "../utils/ApiError";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "/tmp/uploads";
const MAX_SIZE   = 5 * 1024 * 1024; // 5 MB

// Ensure upload dir exists on startup
fs.mkdir(UPLOAD_DIR, { recursive: true }).catch(console.error);

/**
 * Parses multipart body (raw Buffer from express.raw()), compresses the image
 * with sharp, and attaches { filePath, publicUrl } to req.
 *
 * Use express.raw({ type: "image/*", limit: "5mb" }) before this middleware.
 */
export async function processImage(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const body = req.body as Buffer;

  if (!Buffer.isBuffer(body) || body.length === 0) return next();
  if (body.length > MAX_SIZE) return next(ApiError.badRequest("Image exceeds 5 MB limit"));

  try {
    const hash    = crypto.createHash("sha256").update(body).digest("hex").slice(0, 16);
    const outName = `${hash}.webp`;
    const outPath = path.join(UPLOAD_DIR, outName);

    await sharp(body)
      .resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(outPath);

    (req as Request & { uploadedFile?: { filePath: string; hash: string } }).uploadedFile = {
      filePath: outPath,
      hash:     outName,
    };

    next();
  } catch (err) {
    console.error("[ImageUpload]", err);
    next(ApiError.badRequest("Invalid image data"));
  }
}
