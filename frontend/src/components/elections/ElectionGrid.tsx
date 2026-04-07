"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api }           from "@/lib/api";
import { Election }      from "@/types";
import { StatusBadge }   from "./StatusBadge";
import { CountdownTimer } from "./CountdownTimer";

interface Props {
  status?: string;
  search?: string;
  limit?:  number;
}

interface ApiResponse {
  data:       Election[];
  pagination: { page: number; total: number; pages: number };
}

export function ElectionGrid({ status, search, limit = 12 }: Props) {
  const [elections, setElections] = useState<Election[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [page,      setPage]      = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error,     setError]     = useState("");

  const load = useCallback(async (p: number) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page:  String(p),
        limit: String(limit),
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
      });
      const res = await api.get<ApiResponse>(`/elections?${params}`);
      setElections(res.data);
      setTotalPages(res.pagination.pages);
    } catch {
      setError("Failed to load elections");
    } finally {
      setLoading(false);
    }
  }, [status, search, limit]);

  useEffect(() => {
    setPage(1);
  }, [status, search]);

  useEffect(() => {
    load(page);
  }, [page, load]);

  if (loading) return <GridSkeleton />;
  if (error)   return <p className="text-sm" style={{ color: "var(--danger)" }}>{error}</p>;
  if (!elections.length) return <Empty status={status} />;

  return (
    <div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {elections.map((e, i) => (
          <ElectionCard key={e.id} election={e} index={i} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-10">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn btn-outline text-sm px-4 py-2 disabled:opacity-30"
          >
            Previous
          </button>
          <span className="flex items-center px-4 text-sm" style={{ color: "var(--text-muted)" }}>
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="btn btn-outline text-sm px-4 py-2 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function ElectionCard({ election, index }: { election: Election; index: number }) {
  const totalVotes = election.candidates.reduce((a, c) => a + c.voteCount, 0);
  const topCandidates = [...election.candidates]
    .sort((a, b) => b.voteCount - a.voteCount)
    .slice(0, 2);

  return (
    <Link
      href={`/elections/${election.id}`}
      className="card group block p-5 transition-all duration-200 animate-fade-in"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      {/* Status + countdown */}
      <div className="flex items-center justify-between mb-4">
        <StatusBadge status={election.status} />
        {election.status === "ACTIVE" && (
          <CountdownTimer endTime={election.endTime} compact />
        )}
      </div>

      {/* Title */}
      <h3
        className="font-semibold leading-snug mb-2 group-hover:text-[var(--accent)] transition-colors line-clamp-2"
        style={{ color: "var(--text-primary)" }}
      >
        {election.title}
      </h3>

      <p className="text-sm leading-relaxed mb-5 line-clamp-2" style={{ color: "var(--text-muted)" }}>
        {election.description}
      </p>

      {/* Top candidates mini bar */}
      {topCandidates.length > 0 && (
        <div className="space-y-2 mb-4">
          {topCandidates.map((c) => {
            const pct = totalVotes > 0 ? Math.round((c.voteCount / totalVotes) * 100) : 0;
            return (
              <div key={c.id}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="truncate max-w-[70%]" style={{ color: "var(--text-secondary)" }}>
                    {c.name}
                  </span>
                  <span className="font-medium" style={{ color: "var(--text-primary)" }}>{pct}%</span>
                </div>
                <div className="vote-bar">
                  <div className="vote-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div
        className="flex items-center justify-between text-sm pt-3 mt-2"
        style={{
          borderTop: "1px solid var(--border)",
          color: "var(--text-muted)",
        }}
      >
        <span>{totalVotes} {totalVotes === 1 ? "vote" : "votes"}</span>
        <span>{election.candidates.length} candidates</span>
      </div>
    </Link>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="card p-5 animate-pulse">
          <div className="h-6 w-16 mb-4" style={{ background: "var(--border)" }} />
          <div className="h-5 w-3/4 mb-2" style={{ background: "var(--border)" }} />
          <div className="h-4 w-full mb-1" style={{ background: "var(--border)" }} />
          <div className="h-4 w-2/3 mb-6" style={{ background: "var(--border)" }} />
          <div className="h-1.5 w-full mb-2" style={{ background: "var(--border)" }} />
          <div className="h-1.5 w-full" style={{ background: "var(--border)" }} />
        </div>
      ))}
    </div>
  );
}

function Empty({ status }: { status?: string }) {
  return (
    <div className="text-center py-20" style={{ color: "var(--text-muted)" }}>
      <svg
        className="mx-auto mb-4 w-12 h-12 opacity-20"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
      <p className="text-sm">No {status?.toLowerCase() ?? ""} elections found</p>
    </div>
  );
}
