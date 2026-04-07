"use client";

import { useState, useCallback } from "react";
import { useRouter }             from "next/navigation";
import { useAuth }               from "@/hooks/useAuth";
import { z }                     from "zod";

type Mode = "login" | "register";

const LoginSchema = z.object({
  email:    z.string().email("Invalid email"),
  password: z.string().min(1, "Password required"),
});

const RegisterSchema = z.object({
  email:        z.string().email("Invalid email"),
  password:     z.string().min(8, "Min 8 characters"),
  displayName:  z.string().min(2, "Min 2 characters"),
  walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid address").optional().or(z.literal("")),
});

export default function AuthPage() {
  const router       = useRouter();
  const { login, register } = useAuth();
  const [mode, setMode]     = useState<Mode>("login");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors]   = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");

  const [form, setForm] = useState({
    email: "", password: "", displayName: "", walletAddress: "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((p) => ({ ...p, [k]: e.target.value }));
    setErrors((p) => ({ ...p, [k]: "" }));
    setServerError("");
  };

  const submit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    try {
      if (mode === "login") {
        const data = LoginSchema.parse(form);
        setLoading(true);
        await login(data.email, data.password);
        router.push("/elections");
      } else {
        const data = RegisterSchema.parse({ ...form, walletAddress: form.walletAddress || undefined });
        setLoading(true);
        await register(data.email, data.password, data.displayName, data.walletAddress || undefined);
        router.push("/elections");
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        const map: Record<string, string> = {};
        err.errors.forEach((e) => { if (e.path[0]) map[e.path[0] as string] = e.message; });
        setErrors(map);
      } else if (err instanceof Error) {
        setServerError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [form, mode, login, register, router]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md animate-fade-in">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1
            className="text-2xl font-medium"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {mode === "login" ? "Welcome back" : "Create account"}
          </h1>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
            {mode === "login"
              ? "Sign in to your account"
              : "Get started with VoteChain"
            }
          </p>
        </div>

        {/* Mode toggle */}
        <div
          className="flex mb-6 p-1 rounded-lg"
          style={{ background: "var(--bg-subtle)" }}
        >
          {(["login", "register"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setErrors({}); setServerError(""); }}
              className="flex-1 py-2.5 text-sm font-medium rounded-md transition-all duration-200"
              style={{
                background: mode === m ? "var(--surface)" : "transparent",
                color: mode === m ? "var(--text-primary)" : "var(--text-muted)",
                boxShadow: mode === m ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
              }}
            >
              {m === "login" ? "Sign in" : "Register"}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={submit} className="card p-6 flex flex-col gap-4">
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

          {mode === "register" && (
            <Field label="Display name" error={errors.displayName}>
              <input className="input" placeholder="John Doe" value={form.displayName} onChange={set("displayName")} />
            </Field>
          )}

          <Field label="Email" error={errors.email}>
            <input className="input" type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} autoComplete="email" />
          </Field>

          <Field label="Password" error={errors.password}>
            <input className="input" type="password" placeholder="••••••••" value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </Field>

          {mode === "register" && (
            <Field label="Wallet address (optional)" error={errors.walletAddress}>
              <input className="input" placeholder="0x..." value={form.walletAddress} onChange={set("walletAddress")} />
              <p className="text-xs mt-1.5" style={{ color: "var(--text-muted)" }}>
                Link your MetaMask wallet to enable on-chain voting
              </p>
            </Field>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary mt-2 py-3 disabled:opacity-50"
          >
            {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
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
        <p className="text-xs mt-1" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
