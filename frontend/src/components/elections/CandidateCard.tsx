// ── CandidateCard ─────────────────────────────────────────────────────────────
"use client";

import { Candidate } from "@/types";

interface CandidateCardProps {
  candidate:   Candidate;
  totalVotes:  number;
  isSelected:  boolean;
  canSelect:   boolean;
  showResults: boolean;
  onSelect:    () => void;
}

export function CandidateCard({
  candidate, totalVotes, isSelected, canSelect, showResults, onSelect,
}: CandidateCardProps) {
  const pct = totalVotes > 0 ? Math.round((candidate.voteCount / totalVotes) * 100) : 0;

  return (
    <div
      onClick={() => canSelect && onSelect()}
      className="card p-5 transition-all duration-200 cursor-pointer"
      style={{
        borderColor: isSelected ? "var(--accent)" : undefined,
        background: isSelected ? "var(--accent-subtle)" : undefined,
      }}
    >
      <div className="flex items-start justify-between mb-3">
        <h3
          className="font-semibold text-base"
          style={{ color: isSelected ? "var(--accent)" : "var(--text-primary)" }}
        >
          {candidate.name}
        </h3>
        {isSelected && (
          <span
            className="text-xs font-medium px-2 py-0.5 rounded-full"
            style={{
              background: "var(--accent-subtle)",
              color: "var(--accent)",
              border: "1px solid var(--accent-border)",
            }}
          >
            Selected
          </span>
        )}
      </div>

      {candidate.description && (
        <p
          className="text-sm leading-relaxed mb-4"
          style={{ color: "var(--text-muted)" }}
        >
          {candidate.description}
        </p>
      )}

      {showResults && (
        <div className="mt-4">
          <div className="flex justify-between text-sm mb-1.5">
            <span style={{ color: "var(--text-muted)" }}>{candidate.voteCount} votes</span>
            <span
              className="font-medium"
              style={{ color: pct >= 50 ? "var(--accent)" : "var(--text-secondary)" }}
            >
              {pct}%
            </span>
          </div>
          <div className="vote-bar">
            <div
              className="vote-bar-fill"
              style={{
                width: `${pct}%`,
                background: pct >= 50 ? "var(--accent)" : "var(--border)",
              }}
            />
          </div>
        </div>
      )}

      {canSelect && !isSelected && (
        <div className="mt-4 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          Click to select
        </div>
      )}
    </div>
  );
}
