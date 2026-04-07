"use client";

import { Election } from "@/types";

export function ResultsChart({ election }: { election: Election }) {
  const sorted = [...election.candidates].sort((a, b) => b.voteCount - a.voteCount);
  const total  = sorted.reduce((a, c) => a + c.voteCount, 0);
  const max    = sorted[0]?.voteCount ?? 1;
  const winner = sorted[0];

  return (
    <div className="card p-6 mb-8 animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>
          Final Results
        </h2>
        <span className="text-sm" style={{ color: "var(--text-muted)" }}>
          {total} total votes
        </span>
      </div>

      {winner && (
        <div
          className="px-4 py-3 mb-6 rounded-lg flex items-center gap-3"
          style={{
            background: "var(--accent-subtle)",
            border: "1px solid var(--accent-border)",
          }}
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: "var(--accent)" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-medium" style={{ color: "var(--accent)" }}>Winner</p>
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{winner.name}</p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {winner.voteCount} votes · {total > 0 ? Math.round((winner.voteCount / total) * 100) : 0}%
            </p>
          </div>
        </div>
      )}

      {/* Horizontal bar chart */}
      <div className="space-y-4">
        {sorted.map((c, i) => {
          const pct    = total > 0 ? (c.voteCount / total) * 100 : 0;
          const barPct = max > 0   ? (c.voteCount / max)   * 100 : 0;
          const isWin  = i === 0;

          return (
            <div key={c.id}>
              <div className="flex items-center justify-between text-sm mb-2">
                <span
                  className="font-medium truncate max-w-[60%]"
                  style={{ color: isWin ? "var(--accent)" : "var(--text-primary)" }}
                >
                  {c.name}
                </span>
                <span className="text-sm tabular-nums ml-4" style={{ color: "var(--text-muted)" }}>
                  {c.voteCount} · <span className="font-medium">{Math.round(pct)}%</span>
                </span>
              </div>
              <div className="vote-bar">
                <div
                  className="vote-bar-fill"
                  style={{
                    width:      `${barPct}%`,
                    background: isWin ? "var(--accent)" : "var(--border)",
                    transition: "width 0.6s ease-out",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
