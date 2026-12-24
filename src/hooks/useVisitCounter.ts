import { useEffect, useState } from "react";

const COUNTAPI_BASE = "https://countapi.mileshilliard.com/api/v1";
const COUNTER_KEY = "amans-watchlist-vault-visits-v1";
const SESSION_FLAG = "vault_visit_counted_v1";
const SESSION_VALUE = "vault_visit_count_cache_v1";

export interface VisitCounterState {
  count: number | null;
  isLoading: boolean;
  error: string | null;
}

// Module-level shared store so App.tsx and Stats.tsx never duplicate requests
// or double-increment under React StrictMode.
let state: VisitCounterState = {
  count: readCachedCount(),
  isLoading: true,
  error: null,
};

let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function readCachedCount(): number | null {
  try {
    const raw = sessionStorage.getItem(SESSION_VALUE);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function notify() {
  for (const listener of listeners) listener();
}

function updateState(next: VisitCounterState) {
  state = next;
  notify();
}

async function fetchCounter(increment: boolean): Promise<number> {
  const action = increment ? "hit" : "get";
  const res = await fetch(`${COUNTAPI_BASE}/${action}/${COUNTER_KEY}`);

  // If read-only GET hits a brand-new uninitialized key, initialize cleanly with hit once
  if (!increment && res.status === 404) {
    return fetchCounter(true);
  }

  if (!res.ok) {
    throw new Error(`Counter API returned HTTP ${res.status}`);
  }

  const data = await res.json();
  const numeric = Number(data?.value);
  if (!Number.isFinite(numeric)) {
    throw new Error("Invalid counter response");
  }
  return numeric;
}

function ensureTracked(): Promise<void> {
  if (inFlight) return inFlight;

  inFlight = (async () => {
    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(SESSION_FLAG) === "1";
    } catch {
      alreadyCounted = false;
    }

    try {
      const value = await fetchCounter(!alreadyCounted);
      try {
        sessionStorage.setItem(SESSION_FLAG, "1");
        sessionStorage.setItem(SESSION_VALUE, String(value));
      } catch {
        // Ignore storage errors (private mode / blocked storage)
      }
      updateState({ count: value, isLoading: false, error: null });
    } catch (err) {
      updateState({
        count: state.count,
        isLoading: false,
        error: err instanceof Error ? err.message : "Unable to load visit count",
      });
    }
  })();

  return inFlight;
}

/**
 * Tracks global website visits once per browser session and returns the
 * live count from CountAPI (no backend or signup required).
 * Safe to call from multiple components — shares one request & state.
 */
export function useVisitCounter(): VisitCounterState {
  const [snapshot, setSnapshot] = useState<VisitCounterState>(state);

  useEffect(() => {
    const listener = () => setSnapshot(state);
    listeners.add(listener);
    ensureTracked();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return snapshot;
}
