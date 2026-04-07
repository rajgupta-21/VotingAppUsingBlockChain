"use client";

import { BrowserProvider, JsonRpcSigner } from "ethers";
import { createContext, useCallback, useEffect, useState } from "react";

interface Web3State {
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  account: string | null;
  chainId: number | null;
  connecting: boolean;
  error: string | null;
}

export interface Web3ContextValue extends Web3State {
  connect: () => Promise<void>;
  disconnect: () => void;
}

export const Web3Context = createContext<Web3ContextValue | null>(null);

const EXPECTED_CHAIN = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? 31337);

export function Web3Provider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Web3State>({
    provider: null,
    signer: null,
    account: null,
    chainId: null,
    connecting: false,
    error: null,
  });

  const connect = useCallback(async () => {
    if (typeof window === "undefined" || !window.ethereum) {
      setState((p) => ({
        ...p,
        error: "MetaMask not detected. Install it at metamask.io",
      }));
      return;
    }
    setState((p) => ({ ...p, connecting: true, error: null }));

    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const chainId = Number(network.chainId);

      if (chainId !== EXPECTED_CHAIN) {
        try {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: `0x${EXPECTED_CHAIN.toString(16)}` }],
          });
        } catch {
          setState((p) => ({
            ...p,
            error: `Wrong network. Expected chain ${EXPECTED_CHAIN}`,
            connecting: false,
          }));
          return;
        }
      }

      setState({
        provider,
        signer,
        account: accounts[0],
        chainId,
        connecting: false,
        error: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      setState((p) => ({ ...p, error: msg, connecting: false }));
    }
  }, []);

  const disconnect = useCallback(() => {
    setState({
      provider: null,
      signer: null,
      account: null,
      chainId: null,
      connecting: false,
      error: null,
    });
  }, []);

  // Listen for account / chain changes
  useEffect(() => {
    if (typeof window === "undefined" || !window.ethereum) return;

    const onAccounts = (...args: unknown[]) => {
      const accounts = Array.isArray(args[0]) ? (args[0] as string[]) : [];
      if (accounts.length === 0) disconnect();
      else setState((p) => ({ ...p, account: accounts[0] }));
    };

    const onChain = () => disconnect(); // Force reconnect on chain change

    window.ethereum.on("accountsChanged", onAccounts);
    window.ethereum.on("chainChanged", onChain);

    return () => {
      window.ethereum?.removeListener("accountsChanged", onAccounts);
      window.ethereum?.removeListener("chainChanged", onChain);
    };
  }, [disconnect]);

  return (
    <Web3Context.Provider value={{ ...state, connect, disconnect }}>
      {children}
    </Web3Context.Provider>
  );
}

// Extend window type
declare global {
  interface Window {
    ethereum?: {
      request: (args: {
        method: string;
        params?: unknown[];
      }) => Promise<unknown>;
      on: (event: string, handler: (...args: unknown[]) => void) => void;
      removeListener: (
        event: string,
        handler: (...args: unknown[]) => void,
      ) => void;
    };
  }
}
