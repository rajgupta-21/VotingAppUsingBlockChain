"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Stats { active: number; total: number; totalVotes: number; }

export function StatsBar() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api.get<{ data: { status: string; totalVotes: number }[]; pagination: { total: number } }>(
      "/elections?limit=100"
    ).then((res) => {
      const active     = res.data.filter((e) => e.status === "ACTIVE").length;
      const totalVotes = res.data.reduce((a, e) => a + (e.totalVotes ?? 0), 0);
      setStats({ active, total: res.pagination.total, totalVotes });
    }).catch(() => null);
  }, []);

  const items = [
    { label: "Live Elections", value: stats?.active     ?? "—" },
    { label: "Total Elections", value: stats?.total     ?? "—" },
    { label: "Votes Cast",      value: stats?.totalVotes ?? "—" },
    { label: "Network",        value: "Ethereum"        },
  ];

  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-lg overflow-hidden"
      style={{
        background: "var(--border)",
        border: "1px solid var(--border)",
      }}
    >
      {items.map(({ label, value }) => (
        <div
          key={label}
          className="px-6 py-5 text-center"
          style={{ background: "var(--surface)" }}
        >
          <div
            className="text-2xl font-semibold tabular-nums mb-1"
            style={{ color: "var(--accent)" }}
          >
            {value}
          </div>
          <div className="text-sm" style={{ color: "var(--text-muted)" }}>
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}
