"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useWeb3 } from "@/hooks/useWeb3";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { account, connect, connecting } = useWeb3();

  const truncate = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

  const navLinks = [
    { href: "/elections", label: "Elections" },
    { href: "/elections/create", label: "Create" },
  ];

  return (
    <header
      style={{
        background: "var(--surface)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      <nav className="max-w-6xl mx-auto px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div
            className="w-7 h-7 rounded-md flex items-center justify-center"
            style={{ background: "var(--accent)" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <span
            className="font-semibold text-lg tracking-tight"
            style={{ fontFamily: "var(--font-display)" }}
          >
            VoteChain
          </span>
        </Link>

        {/* Center nav */}
        <div className="hidden sm:flex items-center gap-1">
          {navLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="px-4 py-2 text-sm rounded-md transition-colors duration-150"
              style={{
                color: pathname.startsWith(href) ? "var(--accent)" : "var(--text-secondary)",
                background: pathname.startsWith(href) ? "var(--accent-subtle)" : "transparent",
                fontWeight: pathname.startsWith(href) ? 500 : 400,
              }}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2">
          <ThemeToggle />

          {/* Wallet */}
          {account ? (
            <button
              className="hidden sm:flex items-center gap-2 text-sm px-3 py-1.5 rounded-md transition-colors"
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border)",
                color: "var(--text-secondary)",
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: "var(--accent)" }}
              />
              {truncate(account)}
            </button>
          ) : (
            <button
              onClick={connect}
              disabled={connecting}
              className="hidden sm:flex btn btn-primary text-xs"
            >
              {connecting ? "Connecting…" : "Connect Wallet"}
            </button>
          )}

          {/* Auth */}
          {user ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push("/dashboard")}
                className="text-sm px-3 py-1.5 rounded-md transition-colors"
                style={{
                  color: "var(--text-secondary)",
                }}
              >
                {user.displayName ?? user.email.split("@")[0]}
              </button>
              <button
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
                className="text-sm px-3 py-1.5 rounded-md transition-colors"
                style={{ color: "var(--text-muted)" }}
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link href="/auth" className="btn btn-primary text-xs px-4 py-2">
              Sign in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
