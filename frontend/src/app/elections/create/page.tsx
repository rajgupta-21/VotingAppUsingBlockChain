"use client";

import { useState, useCallback } from "react";
import { useRouter }   from "next/navigation";
import { useAuth }     from "@/hooks/useAuth";
import { useWeb3 }     from "@/hooks/useWeb3";
import { api }         from "@/lib/api";
import { z }           from "zod";

const Schema = z.object({
  title:           z.string().min(3, "Min 3 chars").max(200),
  description:     z.string().min(10, "Min 10 chars").max(5000),
  startTime:       z.string().min(1, "Required"),
  endTime:         z.string().min(1, "Required"),
  allowDelegation: z.boolean(),
  isRestricted:    z.boolean(),
});

interface CandidateInput { name: string; description: string; imageHash: string; }

export default function CreateElectionPage() {
  const router       = useRouter();
  const { user }     = useAuth();
  const { account, connect } = useWeb3();

  const [form, setForm] = useState({
    title: "", description: "", startTime: "", endTime: "",
    allowDelegation: false, isRestricted: false,
  });
  const [candidates, setCandidates] = useState<CandidateInput[]>([
    { name: "", description: "", imageHash: "" },
    { name: "", description: "", imageHash: "" },
  ]);
  const [errors,  setErrors]  = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const setField = (k: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const val = e.target.type === "checkbox"
      ? (e.target as HTMLInputElement).checked
      : e.target.value;
    setForm((p) => ({ ...p, [k]: val }));
    setErrors((p) => ({ ...p, [k]: "" }));
  };

  const setCandidate = (i: number, k: keyof CandidateInput) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setCandidates((p) => p.map((c, j) => j === i ? { ...c, [k]: e.target.value } : c));
  };

  const addCandidate = () => {
    if (candidates.length >= 50) return;
    setCandidates((p) => [...p, { name: "", description: "", imageHash: "" }]);
  };

  const removeCandidate = (i: number) => {
    if (candidates.length <= 2) return;
    setCandidates((p) => p.filter((_, j) => j !== i));
  };

  const submit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    if (!user)    { router.push("/auth"); return; }
    if (!account) { await connect(); return; }

    try {
      Schema.parse(form);

      const validCandidates = candidates.filter((c) => c.name.trim());
      if (validCandidates.length < 2) {
        setErrors((p) => ({ ...p, candidates: "At least 2 named candidates required" }));
        return;
      }

      if (new Date(form.startTime) >= new Date(form.endTime)) {
        setErrors((p) => ({ ...p, endTime: "Must be after start time" }));
        return;
      }

      setLoading(true);

      const election = await api.post<{ id: string }>("/elections", {
        ...form,
        startTime:  new Date(form.startTime).toISOString(),
        endTime:    new Date(form.endTime).toISOString(),
        candidates: validCandidates,
      });

      router.push(`/elections/${election.id}`);
    } catch (err) {
      if (err instanceof z.ZodError) {
        const map: Record<string, string> = {};
        err.errors.forEach((e) => { if (e.path[0]) map[e.path[0] as string] = e.message; });
        setErrors(map);
      } else {
        setServerError(err instanceof Error ? err.message : "Failed to create election");
      }
    } finally {
      setLoading(false);
    }
  }, [form, candidates, user, account, connect, router]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <p className="mb-6 text-sm" style={{ color: "var(--text-muted)" }}>
          You must be logged in to create an election.
        </p>
        <button onClick={() => router.push("/auth")} className="btn btn-primary px-6 py-2.5">
          Sign in
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 animate-fade-in">
      <div className="mb-10">
        <h1 className="text-2xl font-medium" style={{ fontFamily: "var(--font-display)" }}>
          Create Election
        </h1>
        <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
          Set up a new decentralized election
        </p>
      </div>

      <form onSubmit={submit} className="space-y-8">
        {serverError && (
          <div
            className="px-4 py-3 text-sm rounded-lg"
            style={{
              background: "var(--danger-subtle)",
              border: "1px solid rgba(220, 38, 38, 0.2)",
              color: "var(--danger)",
            }}
          >
            {serverError}
          </div>
        )}

        {/* Basic Info */}
        <div className="card p-6">
          <h3 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
            Election Details
          </h3>
          <div className="space-y-4">
            <Field label="Title" error={errors.title}>
              <input className="input" placeholder="2024 Board of Directors Election" value={form.title} onChange={setField("title")} />
            </Field>
            <Field label="Description" error={errors.description}>
              <textarea
                className="input min-h-[100px] resize-y"
                placeholder="Describe the purpose and rules of this election…"
                value={form.description}
                onChange={setField("description") as React.ChangeEventHandler}
              />
            </Field>
          </div>
        </div>

        {/* Timing */}
        <div className="card p-6">
          <h3 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
            Schedule
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start time" error={errors.startTime}>
              <input className="input" type="datetime-local" value={form.startTime} onChange={setField("startTime")} />
            </Field>
            <Field label="End time" error={errors.endTime}>
              <input className="input" type="datetime-local" value={form.endTime} onChange={setField("endTime")} />
            </Field>
          </div>
        </div>

        {/* Options */}
        <div className="card p-6">
          <h3 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
            Options
          </h3>
          <div className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.allowDelegation}
                onChange={setField("allowDelegation") as React.ChangeEventHandler}
                className="w-4 h-4 rounded"
                style={{ accentColor: "var(--accent)" }}
              />
              <div>
                <span className="text-sm">Allow vote delegation</span>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Voters may delegate their vote to another address
                </p>
              </div>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isRestricted}
                onChange={setField("isRestricted") as React.ChangeEventHandler}
                className="w-4 h-4 rounded"
                style={{ accentColor: "var(--accent)" }}
              />
              <div>
                <span className="text-sm">Restricted election</span>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Only registered wallet addresses may vote
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Candidates */}
        <div className="card p-6">
          <h3 className="text-sm font-medium mb-4" style={{ color: "var(--text-secondary)" }}>
            Candidates ({candidates.filter((c) => c.name.trim()).length})
          </h3>
          {errors.candidates && (
            <p className="text-xs mb-4" style={{ color: "var(--danger)" }}>{errors.candidates}</p>
          )}
          <div className="space-y-4">
            {candidates.map((c, i) => (
              <div key={i} className="p-4 rounded-lg" style={{ background: "var(--bg-subtle)" }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
                    Candidate {i + 1}
                  </span>
                  {candidates.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeCandidate(i)}
                      className="text-xs transition-colors"
                      style={{ color: "var(--danger)" }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="space-y-3">
                  <input
                    className="input text-sm"
                    placeholder="Candidate name *"
                    value={c.name}
                    onChange={setCandidate(i, "name")}
                  />
                  <textarea
                    className="input text-sm min-h-[60px] resize-y"
                    placeholder="Short bio / platform"
                    value={c.description}
                    onChange={setCandidate(i, "description") as React.ChangeEventHandler}
                  />
                  <input
                    className="input text-sm"
                    placeholder="IPFS image hash (optional)"
                    value={c.imageHash}
                    onChange={setCandidate(i, "imageHash")}
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addCandidate}
            disabled={candidates.length >= 50}
            className="btn btn-outline mt-4 w-full py-3 text-sm disabled:opacity-40"
          >
            + Add Candidate
          </button>
        </div>

        {/* Submit */}
        <div className="pt-4">
          {!account && (
            <p className="text-sm mb-4" style={{ color: "var(--warning)" }}>
              Connect your wallet — deploying creates an on-chain transaction.
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full py-3 text-base disabled:opacity-40"
          >
            {loading ? "Deploying…" : "Deploy Election"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
        {label}
      </label>
      {children}
      {error && (
        <p className="text-xs mt-1" style={{ color: "var(--danger)" }}>{error}</p>
      )}
    </div>
  );
}
