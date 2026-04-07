"use client";

import { CandidateCard } from "@/components/elections/CandidateCard";
import { CountdownTimer } from "@/components/elections/CountdownTimer";
import { ResultsChart } from "@/components/elections/ResultsChart";
import { StatusBadge } from "@/components/elections/StatusBadge";
import { VoteConfirmModal } from "@/components/elections/VoteConfirmModal";
import { useAuth } from "@/hooks/useAuth";
import { useWeb3 } from "@/hooks/useWeb3";
import { api } from "@/lib/api";
import { Election } from "@/types";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ElectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { signer, account, connect } = useWeb3();
  const router = useRouter();

  const [election, setElection] = useState<Election | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [hasVoted, setHasVoted] = useState(false);
  const [voteLoading, setVoteLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.get<Election>(`/elections/${id}`);
        setElection(data);
      } catch {
        router.push("/elections");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, router]);

  useEffect(() => {
    if (!user || !election) return;
    api
      .get<{ hasVoted: boolean }>(`/votes/status/${id}`)
      .then((d) => setHasVoted(d.hasVoted))
      .catch(() => null);
  }, [user, election, id]);

  const handleVote = async () => {
    if (!selectedId || !signer || !election) return;
    setVoteLoading(true);
    setError("");

    try {
      const { getVotingContract } = await import("@/lib/contract");
      const contract = await getVotingContract(signer);
      const candidate = election.candidates.find((c) => c.id === selectedId);
      if (!candidate) throw new Error("Candidate not found");

      const tx = await contract.castVote(
        BigInt(election.contractId),
        BigInt(candidate.contractId),
      );
      const receipt = await tx.wait(1);
      if (!receipt) throw new Error("Transaction receipt missing");
      // Confirm with backend
      await api.post("/votes/cast", {
        electionId: election.id,
        candidateId: selectedId,
        txHash: receipt.hash,
      });

      setHasVoted(true);
      setShowModal(false);

      // Refresh election data
      const updated = await api.get<Election>(`/elections/${id}`);
      setElection(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setVoteLoading(false);
    }
  };

  if (loading) return (
    <div className="max-w-5xl mx-auto px-4 py-24 text-center">
      <div className="text-sm animate-pulse" style={{ color: "var(--text-muted)" }}>
        Loading election…
      </div>
    </div>
  );
  if (!election) return null;

  const isActive = election.status === "ACTIVE";
  const isClosed = election.status === "CLOSED";
  const canVote = isActive && user && account && !hasVoted;
  const totalVotes = election.candidates.reduce((a, c) => a + c.voteCount, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="text-sm mb-8" style={{ color: "var(--text-muted)" }}>
        <button
          onClick={() => router.push("/elections")}
          className="hover:text-[var(--accent)] transition-colors"
        >
          Elections
        </button>
        <span className="mx-2">/</span>
        <span style={{ color: "var(--text-primary)" }}>{election.title}</span>
      </nav>

      {/* Header card */}
      <div className="card p-6 sm:p-8 mb-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <StatusBadge status={election.status} />
          {isActive && <CountdownTimer endTime={election.endTime} />}
        </div>

        <h1
          className="text-2xl sm:text-3xl font-medium mb-3 leading-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {election.title}
        </h1>

        <p
          className="text-sm leading-relaxed mb-6 max-w-2xl"
          style={{ color: "var(--text-secondary)" }}
        >
          {election.description}
        </p>

        <div className="flex flex-wrap gap-6 text-sm" style={{ color: "var(--text-muted)" }}>
          <span>
            Starts: {new Date(election.startTime).toLocaleString()}
          </span>
          <span>
            Ends: {new Date(election.endTime).toLocaleString()}
          </span>
          <span style={{ color: "var(--accent)" }}>
            {totalVotes} votes
          </span>
        </div>
      </div>

      {/* Results chart (closed elections) */}
      {isClosed && <ResultsChart election={election} />}

      {/* Wallet warning */}
      {isActive && user && !account && (
        <div
          className="p-4 mb-6 rounded-lg"
          style={{
            background: "rgba(234, 179, 8, 0.1)",
            border: "1px solid rgba(234, 179, 8, 0.2)",
          }}
        >
          <p className="text-sm font-medium mb-2" style={{ color: "var(--warning)" }}>
            Wallet required
          </p>
          <p className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>
            Connect your MetaMask wallet to cast a vote on-chain.
          </p>
          <button onClick={connect} className="btn btn-outline text-sm px-4 py-2">
            Connect MetaMask
          </button>
        </div>
      )}

      {/* Already voted */}
      {hasVoted && (
        <div
          className="p-4 mb-6 rounded-lg"
          style={{
            background: "var(--accent-subtle)",
            border: "1px solid var(--accent-border)",
          }}
        >
          <p className="text-sm font-medium" style={{ color: "var(--accent)" }}>
            ✓ Your vote has been recorded on-chain
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          className="p-4 mb-6 rounded-lg"
          style={{
            background: "var(--danger-subtle)",
            border: "1px solid rgba(220, 38, 38, 0.2)",
          }}
        >
          <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>
        </div>
      )}

      {/* Candidates */}
      <h2 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
        Candidates ({election.candidates.length})
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        {election.candidates.map((candidate) => (
          <CandidateCard
            key={candidate.id}
            candidate={candidate}
            totalVotes={totalVotes}
            isSelected={selectedId === candidate.id}
            canSelect={!!canVote}
            showResults={isClosed || hasVoted}
            onSelect={() => setSelectedId(candidate.id)}
          />
        ))}
      </div>

      {/* Vote button */}
      {canVote && (
        <div className="mt-8 flex justify-center">
          <button
            onClick={() => setShowModal(true)}
            disabled={!selectedId}
            className="btn btn-primary px-10 py-3 text-base disabled:opacity-40"
          >
            {selectedId ? "Cast Vote" : "Select a Candidate"}
          </button>
        </div>
      )}

      {/* Confirm modal */}
      {showModal && selectedId && (
        <VoteConfirmModal
          candidate={election.candidates.find((c) => c.id === selectedId)!}
          election={election}
          loading={voteLoading}
          onConfirm={handleVote}
          onCancel={() => setShowModal(false)}
        />
      )}
    </div>
  );
}
