import { Contract, ContractTransactionResponse, JsonRpcSigner } from "ethers";

// This will be populated by the deploy script
let deploymentCache: { address: string; abi: unknown[] } | null = null;

async function getDeployment() {
  if (deploymentCache) return deploymentCache;
  try {
    const mod = await import("./contracts/deployment.json");
    const dep = mod.default || mod;
    if (!dep || !dep.address) {
      throw new Error("Contract address missing in deployment.json");
    }
    deploymentCache = dep as { address: string; abi: unknown[] };
    return deploymentCache;
  } catch (err) {
    console.error("[Contract] Failed to load deployment.json:", err);
    throw new Error("Failed to load voting contract configuration");
  }
}

export async function getVotingContract(signer: JsonRpcSigner): Promise<Contract & {
  castVote(electionId: bigint, candidateId: bigint): Promise<ContractTransactionResponse>;
  delegateVote(electionId: bigint, to: string): Promise<ContractTransactionResponse>;
  hasVoted(electionId: bigint, voter: string): Promise<boolean>;
  voterChoice(electionId: bigint, voter: string): Promise<bigint>;
}> {
  const dep = await getDeployment();
  return new Contract(dep.address, dep.abi as never[], signer) as never;
}

export async function getReadContract(provider: { getSigner?: never } & object) {
  const dep = await getDeployment();
  return new Contract(dep.address, dep.abi as never[], provider as never);
}
