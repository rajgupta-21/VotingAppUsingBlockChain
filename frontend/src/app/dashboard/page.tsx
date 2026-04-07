"use client";

import { useAuth } from "@/hooks/useAuth";
import { useWeb3 } from "@/hooks/useWeb3";
import { api } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface AuditLog {
  id:         string;
  electionId: string | null;
  txHash:     string | null;
  metadata:   Record<string, unknown> | null;
  createdAt:  string;
  election:   { title: string; status: string } | null;
}

interface AdminRequest {
  id:        string;
  userId:    string;
  status:    "PENDING" | "APPROVED" | "REJECTED";
  reason:    string | null;
  createdAt: string;
  user:      { email: string; displayName: string | null; role: string };
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { account, connect, connecting } = useWeb3();

  const [history, setHistory]     = useState<AuditLog[]>([]);
  const [adminReqs, setAdminReqs] = useState<AdminRequest[]>([]);
  const [loading, setLoading]     = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "history" | "settings">("overview");

  // Request Admin state
  const [reqReason, setReqReason] = useState("");
  const [reqLoading, setReqLoading] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);

  useEffect(() => {
    if (!user) { router.push("/auth"); return; }

    const fetchData = async () => {
      try {
        const hist = await api.get<AuditLog[]>("/users/me/vote-history");
        setHistory(hist);

        if (user.role === "ADMIN") {
          const reqs = await api.get<AdminRequest[]>("/users/admin-requests/list");
          setAdminReqs(reqs);
        }
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, router]);

  const handleRequestAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqLoading(true);
    try {
      await api.post("/users/admin-request", { reason: reqReason });
      setReqSuccess(true);
      setReqReason("");
    } catch (err: any) {
      alert(err.message || "Failed to submit request");
    } finally {
      setReqLoading(false);
    }
  };

  const handleProcessRequest = async (id: string, status: "APPROVED" | "REJECTED") => {
    try {
      await api.patch(`/users/admin-requests/${id}`, { status });
      setAdminReqs((prev) => prev.map((r) => r.id === id ? { ...r, status } : r));
    } catch (err: any) {
      alert(err.message || "Failed to process request");
    }
  };

  if (!user) return null;

  const truncate = (addr: string) => `${addr.slice(0, 8)}…${addr.slice(-6)}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
        <div>
          <h1
            className="text-2xl font-medium"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {user.displayName ?? user.email.split("@")[0]}
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            {user.email}
          </p>
        </div>
        <button
          onClick={async () => { await logout(); router.push("/"); }}
          className="btn btn-outline text-sm px-4 py-2 self-start"
          style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
        >
          Sign out
        </button>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-8 p-1 rounded-lg" style={{ background: "var(--bg-subtle)" }}>
        {(["overview", "history", "settings"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="px-5 py-2.5 text-sm font-medium rounded-md transition-all"
            style={{
              background: activeTab === tab ? "var(--surface)" : "transparent",
              color: activeTab === tab ? "var(--text-primary)" : "var(--text-muted)",
              boxShadow: activeTab === tab ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
            }}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-fade-in">
          {/* Stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <StatCard label="Votes Cast" value={history.length} />
            <StatCard
              label="Wallet"
              value={account ? "Connected" : "Disconnected"}
              accent={!!account}
            />
            <StatCard label="Role" value={user.role} />
          </div>

          {/* Admin Requests Management (Admins only) */}
          {user.role === "ADMIN" && adminReqs.filter(r => r.status === "PENDING").length > 0 && (
            <div className="card p-6">
              <h2 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
                Pending Admin Requests
              </h2>
              <div className="space-y-4">
                {adminReqs.filter(r => r.status === "PENDING").map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-lg"
                    style={{ background: "var(--bg-subtle)" }}
                  >
                    <div className="mb-3">
                      <p className="font-medium text-sm">{req.user.displayName || req.user.email}</p>
                      <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                        "{req.reason || "No reason provided"}"
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleProcessRequest(req.id, "APPROVED")}
                        className="btn btn-primary text-xs px-3 py-1.5"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleProcessRequest(req.id, "REJECTED")}
                        className="btn btn-ghost text-xs px-3 py-1.5"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wallet section */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
              Blockchain Wallet
            </h2>
            {account ? (
              <div className="flex items-center gap-3">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: "var(--accent)" }}
                />
                <span className="font-mono text-sm">{truncate(account)}</span>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Chain {process.env.NEXT_PUBLIC_CHAIN_ID ?? 31337}
                </span>
              </div>
            ) : (
              <div>
                <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>
                  Connect MetaMask to cast votes on-chain and verify your identity.
                </p>
                <button
                  onClick={connect}
                  disabled={connecting}
                  className="btn btn-primary text-sm px-5 py-2 disabled:opacity-50"
                >
                  {connecting ? "Connecting…" : "Connect MetaMask"}
                </button>
              </div>
            )}
          </div>

          {/* Quick links */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
              Quick Actions
            </h2>
            <div className="flex flex-wrap gap-3">
              <Link href="/elections" className="btn btn-outline text-sm px-4 py-2">
                Browse Elections
              </Link>
              {(user.role === "ADMIN" || user.role === "ORGANIZER") && (
                <Link href="/elections/create" className="btn btn-outline text-sm px-4 py-2">
                  Create Election
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* History tab */}
      {activeTab === "history" && (
        <div className="animate-fade-in">
          <h2 className="text-sm font-medium mb-6" style={{ color: "var(--text-secondary)" }}>
            Vote History
          </h2>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card p-4 animate-pulse h-16" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-20" style={{ color: "var(--text-muted)" }}>
              <p className="text-sm mb-4">No votes cast yet</p>
              <Link href="/elections" className="btn btn-outline text-sm px-4 py-2">
                Browse Elections →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((log) => (
                <div key={log.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-sm mb-0.5">
                      {log.election?.title ?? log.electionId}
                    </p>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    {log.election?.status && (
                      <span
                        className="text-xs px-2 py-1 rounded-full"
                        style={{
                          background: "var(--bg-subtle)",
                          color: "var(--text-muted)",
                        }}
                      >
                        {log.election.status}
                      </span>
                    )}
                    {log.txHash && (
                      <a
                        href={`https://sepolia.etherscan.io/tx/${log.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs transition-colors"
                        style={{ color: "var(--accent)" }}
                      >
                        {log.txHash.slice(0, 10)}… ↗
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Settings tab */}
      {activeTab === "settings" && (
        <div className="animate-fade-in space-y-6">
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
              Account Info
            </h2>
            <div className="space-y-3">
              <InfoRow label="User ID" value={user.id} mono />
              <InfoRow label="Email" value={user.email} />
              <InfoRow label="Role" value={user.role} />
              <InfoRow label="Wallet" value={user.walletAddress ?? "Not linked"} mono />
              <InfoRow label="Joined" value={new Date(user.createdAt).toLocaleDateString()} />
            </div>
          </div>

          {/* Request Admin Section (Voters only) */}
          {user.role === "VOTER" && (
            <div className="card p-6">
              <h2 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
                Request Admin Status
              </h2>
              {reqSuccess ? (
                <div
                  className="p-4 text-sm rounded-lg"
                  style={{
                    background: "var(--accent-subtle)",
                    border: "1px solid var(--accent-border)",
                    color: "var(--accent)",
                  }}
                >
                  Request submitted successfully! An administrator will review it shortly.
                </div>
              ) : (
                <form onSubmit={handleRequestAdmin} className="space-y-4">
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                    Apply to become an administrator to create and manage elections.
                  </p>
                  <textarea
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder="Briefly state why you need admin privileges..."
                    className="input min-h-[100px]"
                    required
                    minLength={10}
                  />
                  <button
                    disabled={reqLoading}
                    className="btn btn-primary text-sm px-5 py-2 disabled:opacity-50"
                  >
                    {reqLoading ? "Submitting…" : "Submit Request"}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="card p-6">
            <h2 className="text-sm font-medium mb-2" style={{ color: "var(--text-secondary)" }}>
              Security
            </h2>
            <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
              Sessions are JWT-based with Redis-backed token rotation.
            </p>
            <button
              onClick={async () => { await logout(); router.push("/"); }}
              className="btn btn-danger text-sm px-4 py-2"
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="card p-5 text-center">
      <div
        className="text-2xl font-semibold mb-1"
        style={{ color: accent ? "var(--accent)" : "var(--text-primary)" }}
      >
        {value}
      </div>
      <div className="text-sm" style={{ color: "var(--text-muted)" }}>{label}</div>
    </div>
  );
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div
      className="flex items-start justify-between gap-4 pb-3"
      style={{ borderBottom: "1px solid var(--border)" }}
    >
      <span className="text-sm flex-shrink-0" style={{ color: "var(--text-muted)" }}>{label}</span>
      <span
        className="text-sm text-right break-all"
        style={{
          fontFamily: mono ? "var(--font-mono)" : undefined,
          color: mono ? "var(--text-secondary)" : "var(--text-primary)",
        }}
      >
        {value}
      </span>
    </div>
  );
}
