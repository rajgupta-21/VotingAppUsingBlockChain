"use client";

import { useContext } from "react";
import { Web3Context, Web3ContextValue } from "@/components/providers/Web3Provider";

export function useWeb3(): Web3ContextValue {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used within Web3Provider");
  return ctx;
}
