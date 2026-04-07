import "dotenv/config";
import { createApp } from "./app";
import { blockchainService } from "./services/blockchain";
import { db } from "./services/database";
import { redis } from "./services/redis";
import { startStatusWorker } from "./services/electionStatusService";

const PORT = Number(process.env.PORT) || 4000;

async function bootstrap() {
  // Verify critical services
  await db.$connect();
  console.log("[DB] Connected to MySQL");

  await redis.ping();
  console.log("[Redis] Connected");

  try {
    await blockchainService.init();
    console.log("[Blockchain] Provider connected");
  } catch (err) {
    console.warn("[Blockchain] Failed to initialize (non-fatal):", err instanceof Error ? err.message : String(err));
  }

  // Start background workers
  startStatusWorker(30000); // 30s check

  const app = createApp();

  const server = app.listen(PORT, () => {
    console.log(`[Server] Running on port ${PORT} (${process.env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[Server] ${signal} received — shutting down`);
    server.close(async () => {
      await db.$disconnect();
      redis.disconnect();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

bootstrap().catch((err) => {
  console.error("[Fatal]", err);
  process.exit(1);
});
