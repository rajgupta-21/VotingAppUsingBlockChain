"use client";

import { ElectionGrid } from "@/components/elections/ElectionGrid";
import { StatsBar } from "@/components/elections/StatsBar";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";

export default function HomePage() {
  const { user } = useAuth();
  const canCreate = user?.role === "ADMIN" || user?.role === "ORGANIZER";

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Hero */}
      <section className="mb-16 text-center">
        <h1
          className="text-4xl sm:text-5xl font-semibold mb-4 tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          VoteChain
        </h1>
        <p
          className="max-w-xl mx-auto text-base leading-relaxed mb-8"
          style={{ color: "var(--text-secondary)" }}
        >
          Transparent, tamper-proof elections powered by the Ethereum blockchain.
          Every vote cryptographically sealed. No central authority.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/elections" className="btn btn-primary px-6 py-2.5">
            Browse Elections
          </Link>
          {canCreate && (
            <Link href="/elections/create" className="btn btn-outline px-6 py-2.5">
              Create Election
            </Link>
          )}
        </div>
      </section>

      {/* Stats */}
      <StatsBar />

      {/* Active elections */}
      <section className="mt-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-medium">Live Elections</h2>
          <Link
            href="/elections"
            className="text-sm transition-colors"
            style={{ color: "var(--accent)" }}
          >
            View all →
          </Link>
        </div>
        <ElectionGrid status="ACTIVE" />
      </section>

      {/* Upcoming */}
      <section className="mt-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-medium" style={{ color: "var(--text-secondary)" }}>
            Upcoming
          </h2>
          <Link
            href="/elections?status=PENDING"
            className="text-sm transition-colors"
            style={{ color: "var(--text-muted)" }}
          >
            View all →
          </Link>
        </div>
        <ElectionGrid status="PENDING" />
      </section>
    </div>
  );
}
