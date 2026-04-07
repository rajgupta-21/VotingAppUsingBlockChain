"use client";

import { ElectionGrid } from "@/components/elections/ElectionGrid";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { useState } from "react";

const STATUSES = ["ALL", "ACTIVE", "PENDING", "CLOSED", "CANCELLED"] as const;
type Status = (typeof STATUSES)[number];

export default function ElectionsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<Status>("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const canCreate = user?.role === "ADMIN" || user?.role === "ORGANIZER";

  let debounceTimer: ReturnType<typeof setTimeout>;
  const handleSearch = (v: string) => {
    setSearch(v);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => setDebouncedSearch(v), 400);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
        <div>
          <h1 className="text-2xl font-medium" style={{ fontFamily: "var(--font-display)" }}>
            Elections
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Browse and participate in decentralized voting
          </p>
        </div>
        {canCreate && (
          <Link href="/elections/create" className="btn btn-primary px-5 py-2 self-start">
            + Create Election
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <input
          className="input sm:max-w-xs"
          placeholder="Search elections…"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
        />
        <div className="flex gap-2 flex-wrap">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className="px-3 py-1.5 text-sm rounded-md transition-all duration-150"
              style={{
                background: status === s ? "var(--accent)" : "var(--surface)",
                color: status === s ? "#ffffff" : "var(--text-secondary)",
                border: "1px solid",
                borderColor: status === s ? "var(--accent)" : "var(--border)",
              }}
            >
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <ElectionGrid
        status={status === "ALL" ? undefined : status}
        search={debouncedSearch}
      />
    </div>
  );
}
