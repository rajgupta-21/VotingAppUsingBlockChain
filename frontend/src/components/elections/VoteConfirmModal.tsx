"use client";

import { useEffect } from "react";
import { Candidate, Election } from "@/types";

interface Props {
  candidate: Candidate;
  election:  Election;
  loading:   boolean;
  onConfirm: () => void;
  onCancel:  () => void;
}

export function VoteConfirmModal({ candidate, election, loading, onConfirm, onCancel }: Props) {
  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        className="w-full max-w-md p-6 animate-slide-up"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
        }}
      >
        {/* Header */}
        <div className="text-center mb-6">
          <div
            className="w-12 h-12 rounded-full mx-auto mb-4 flex items-center justify-center"
            style={{ background: "var(--accent-subtle)" }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2
            className="text-xl font-semibold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Confirm Vote
          </h2>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
            This action is permanent and recorded on-chain
          </p>
        </div>

        {/* Details */}
        <div className="space-y-3 mb-6">
          <Row label="Election" value={election.title} />
          <Row label="Candidate" value={candidate.name} highlight />
          <Row label="Network" value={`Chain ${process.env.NEXT_PUBLIC_CHAIN_ID ?? 31337}`} />
        </div>

        <div
          className="px-4 py-3 text-sm mb-6 rounded-lg"
          style={{
            background: "rgba(234, 179, 8, 0.1)",
            border: "1px solid rgba(234, 179, 8, 0.2)",
            color: "var(--warning)",
          }}
        >
          MetaMask will open. Sign the transaction to cast your vote. Gas fees apply.
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="btn btn-outline flex-1 py-3 disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="btn btn-primary flex-1 py-3 disabled:opacity-40"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span
                  className="w-4 h-4 border-2 rounded-full"
                  style={{
                    borderColor: "var(--accent)",
                    borderTopColor: "transparent",
                    animation: "spin 0.8s linear infinite",
                  }}
                />
                Signing…
              </span>
            ) : (
              "Cast Vote"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className="flex items-center justify-between pb-3"
      style={{ borderBottom: "1px solid var(--border)" }}
    >
      <span className="text-sm" style={{ color: "var(--text-muted)" }}>{label}</span>
      <span
        className="text-sm font-medium max-w-[60%] text-right truncate"
        style={{ color: highlight ? "var(--accent)" : "var(--text-primary)" }}
      >
        {value}
      </span>
    </div>
  );
}
