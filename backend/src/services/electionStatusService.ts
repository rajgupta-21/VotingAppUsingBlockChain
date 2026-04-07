import { blockchainService } from "./blockchain";
import { db } from "./database";
import { cacheDeletePattern } from "./redis";

/**
 * Periodically checks for and updates election statuses:
 * - PENDING -> ACTIVE (if startTime has passed)
 * - ACTIVE -> CLOSED (if endTime has passed)
 */
export async function updateElectionStatuses() {
  const now = new Date();

  // 1. PENDING -> ACTIVE (only if startTime <= now)
  const pendingElections = await db.election.findMany({
    where: {
      status: "PENDING",
      startTime: { lte: now },
    },
  });

  for (const election of pendingElections) {
    try {
      console.log(`[StatusService] Activating election ${election.id} on-chain...`);
      const tx = await blockchainService.contract.activateElection(BigInt(election.contractId));
      await tx.wait(1);
      
      await db.election.update({
        where: { id: election.id },
        data: { status: "ACTIVE" },
      });
      console.log(`[StatusService] Election ${election.id} is now ACTIVE`);
    } catch (err) {
      console.error(`[StatusService] Failed to activate election ${election.id}:`, err);
    }
  }

  // 2. ACTIVE -> CLOSED (only if endTime <= now)
  const activeElections = await db.election.findMany({
    where: {
      status: "ACTIVE",
      endTime: { lte: now },
    },
  });

  for (const election of activeElections) {
    try {
      console.log(`[StatusService] Closing election ${election.id} on-chain...`);
      const tx = await blockchainService.contract.closeElection(BigInt(election.contractId));
      await tx.wait(1);

      await db.election.update({
        where: { id: election.id },
        data: { status: "CLOSED" },
      });
      console.log(`[StatusService] Election ${election.id} is now CLOSED`);
    } catch (err) {
      console.error(`[StatusService] Failed to close election ${election.id}:`, err);
    }
  }

  if (pendingElections.length > 0 || activeElections.length > 0) {
    // Invalidate caches to show new status in lists
    await cacheDeletePattern("elections:list:*");
  }
}

/**
 * Crawls recent blockchain events to ensure all votes are synced.
 * Useful as a fallback if the live event listener fails.
 */
export async function crawlRecentVotes() {
  try {
    const latestBlock = await blockchainService.readContract.runner?.provider?.getBlockNumber();
    if (!latestBlock) return;

    // Look back ~100 blocks (depending on interval)
    const fromBlock = Math.max(0, latestBlock - 100);
    
    const events = await blockchainService.readContract.queryFilter(
      blockchainService.readContract.filters.VoteCast(),
      fromBlock,
      latestBlock
    );

    if (events.length === 0) return;

    console.log(`[StatusService] Crawler found ${events.length} VoteCast events from block ${fromBlock}`);

    for (const event of events) {
      if ("args" in event) {
        const [electionId, candidateId, voter] = event.args;
        await blockchainService.syncVote(
          Number(electionId),
          Number(candidateId),
          voter,
          event.transactionHash
        );
      }
    }
  } catch (err) {
    console.error("[StatusService] Voter crawler failed:", err);
  }
}

/**
 * Starts a background loop for status updates.
 */
export function startStatusWorker(intervalMs = 30000) {
  console.log(`[StatusService] Starting background worker (interval: ${intervalMs}ms)`);
  
  // Initial run
  updateElectionStatuses().catch(err => console.error("[StatusService] Initial run failed:", err));
  crawlRecentVotes().catch(err => console.error("[StatusService] Initial crawl failed:", err));

  setInterval(async () => {
    try {
      await updateElectionStatuses();
      await crawlRecentVotes();
    } catch (err) {
      console.error("[StatusService] Unexpected error in worker loop:", err);
    }
  }, intervalMs);
}
