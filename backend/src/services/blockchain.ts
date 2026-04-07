import {
  Contract,
  ethers,
  JsonRpcProvider,
  NonceManager,
  Signer,
  Wallet,
  type InterfaceAbi,
} from "ethers";
import fs from "fs";
import path from "path";
import { db } from "./database";
import { cacheDelete, cacheDeletePattern } from "./redis";

interface DeploymentInfo {
  address: string;
  chainId: string;
  abi: InterfaceAbi;
}

class BlockchainService {
  private provider!: JsonRpcProvider;
  private signer!: Signer;
  public contract!: Contract;
  public readContract!: Contract;
  private deployment!: DeploymentInfo;

  async init() {
    const rpcUrl = process.env.BLOCKCHAIN_RPC_URL ?? "http://hardhat:8545";

    // Use a more stable provider configuration for Hardhat/ethers v6
    this.provider = new JsonRpcProvider(rpcUrl, undefined, {
      staticNetwork: true,
    });
    
    await this.provider.getBlockNumber(); // connectivity check

    const deploymentPath =
      process.env.BLOCKCHAIN_DEPLOYMENT_PATH ||
      path.join(__dirname, "../contracts/deployment.json");

    if (!fs.existsSync(deploymentPath)) {
      console.warn(
        "[Blockchain] deployment.json not found — blockchain features disabled",
      );
      return;
    }

    this.deployment = JSON.parse(
      fs.readFileSync(deploymentPath, "utf-8"),
    ) as DeploymentInfo;

    const privateKey = process.env.SIGNER_PRIVATE_KEY;
    if (!privateKey) throw new Error("SIGNER_PRIVATE_KEY not set");

    this.signer = new NonceManager(new Wallet(privateKey, this.provider));
    const abi = this.deployment.abi as InterfaceAbi;

    this.contract = new Contract(this.deployment.address, abi, this.signer);
    this.readContract = new Contract(
      this.deployment.address,
      abi,
      this.provider,
    );

    // Listen for on-chain events and sync to DB
    this.setupEventListeners();
  }

  private setupEventListeners() {
    // We use a robust error-handled listener to prevent the "results is not iterable" crash
    const handleVote = async (electionId: bigint, candidateId: bigint, voter: string, event: any) => {
      try {
        const txHash = event.log.transactionHash;
        console.log(`[Event] VoteCast detected: e=${electionId} c=${candidateId} v=${voter} tx=${txHash}`);
        await this.syncVote(Number(electionId), Number(candidateId), voter, txHash);
      } catch (err) {
        console.error("[Event] Error processing VoteCast event:", err);
      }
    };

    this.readContract.on("VoteCast", handleVote);

    this.readContract.on("ElectionCreated", async (electionId: bigint, title: string, _startTime: bigint, _endTime: bigint, _creator: string, event: any) => {
      console.log(`[Event] ElectionCreated id=${electionId} title=${title} tx=${event.log.transactionHash}`);
    });
  }

  /**
   * Synchronizes a single vote to the database if not already present.
   * Uses txHash unique constraint in AuditLog for idempotency.
   */
  async syncVote(contractElectionId: number, contractCandidateId: number, walletAddress: string, txHash: string) {
    try {
      // 1. Find the local IDs for these contract IDs
      // Use orderBy: { createdAt: "desc" } to handle overlapping contractIds from blockchain resets
      const election = await db.election.findFirst({
        where: { contractId: contractElectionId },
        orderBy: { createdAt: "desc" },
      });

      if (!election) {
        console.warn(`[BlockchainSync] Skipping sync: Election(${contractElectionId}) not found in DB`);
        return;
      }

      const candidate = await db.candidate.findFirst({ 
        where: { 
          contractId: contractCandidateId,
          electionId: election.id 
        } 
      });

      if (!candidate) {
        console.warn(`[BlockchainSync] Skipping sync: Candidate(${contractCandidateId}) for Election(${election.id}) not found in DB`);
        return;
      }

      // Check if already processed (idempotency)
      const existing = await db.auditLog.findUnique({ where: { txHash } });
      if (existing) return;

      console.log(`[BlockchainSync] Syncing missing vote for election ${election.id}, candidate ${candidate.id}`);

      // 2. Perform atomic update
      await db.$transaction([
        db.candidate.update({
          where: { id: candidate.id },
          data:  { voteCount: { increment: 1 } },
        }),
        db.election.update({
          where: { id: election.id },
          data:  { totalVotes: { increment: 1 } },
        }),
        db.auditLog.create({
          data: {
            electionId: election.id,
            action:     "VOTE_CAST",
            txHash,
            metadata:   { candidateId: candidate.id, walletAddress, source: "blockchain_sync" },
          },
        }),
      ]);

      await Promise.all([
        cacheDelete(`elections:${election.id}`),
        cacheDeletePattern("elections:list:*"),
      ]);
    } catch (err) {
      if ((err as any).code === "P2002") {
        // Unique constraint violation (race condition) - safe to ignore
        return;
      }
      throw err;
    }
  }

  async sendTransaction(contractCall: Promise<any>): Promise<any> {
    const nonce = await this.signer.getNonce();
    console.log(`[Blockchain] Sending transaction with nonce: ${nonce}`);
    try {
      const tx = await contractCall;
      console.log(`[Blockchain] Transaction submitted: ${tx.hash} (nonce: ${tx.nonce})`);
      return tx;
    } catch (err) {
      console.error(`[Blockchain] Transaction failed (nonce: ${nonce}):`, err);
      throw err;
    }
  }

  async getElectionFromChain(electionId: bigint) {
    return this.readContract.getElection(electionId);
  }

  async getCandidatesFromChain(electionId: bigint) {
    return this.readContract.getCandidates(electionId);
  }

  async getTxReceipt(txHash: string) {
    return this.provider.getTransactionReceipt(txHash);
  }

  formatEther(wei: bigint): string {
    return ethers.formatEther(wei);
  }

  get contractAddress(): string {
    return this.deployment?.address ?? "";
  }

  get chainId(): string {
    return this.deployment?.chainId ?? "";
  }
}

export const blockchainService = new BlockchainService();
