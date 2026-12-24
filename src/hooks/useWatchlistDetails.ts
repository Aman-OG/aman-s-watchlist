import { useEffect, useState } from "react";
import type { MediaDetails, WatchlistDetailsMap } from "@/types";

let cachedDetails: WatchlistDetailsMap | null = null;
let inFlightLoad: Promise<WatchlistDetailsMap> | null = null;

/**
 * Lazy-loads data/watchlist-details.json into a separate async chunk.
 * Cached in memory after the first load so subsequent navigations are instant.
 */
export function loadWatchlistDetails(): Promise<WatchlistDetailsMap> {
  if (cachedDetails) return Promise.resolve(cachedDetails);
  if (inFlightLoad) return inFlightLoad;

  inFlightLoad = import("../../data/watchlist-details.json")
    .then((mod) => {
      cachedDetails = (mod.default || mod) as WatchlistDetailsMap;
      return cachedDetails;
    })
    .catch((err) => {
      inFlightLoad = null;
      throw err;
    });

  return inFlightLoad;
}

export function getCachedWatchlistDetails(): WatchlistDetailsMap | null {
  return cachedDetails;
}

export function useWatchlistDetails(enabled = true) {
  const [detailsMap, setDetailsMap] = useState<WatchlistDetailsMap | null>(cachedDetails);
  const [isLoading, setIsLoading] = useState(!cachedDetails && enabled);

  useEffect(() => {
    if (!enabled) return;
    if (cachedDetails) {
      setDetailsMap(cachedDetails);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    loadWatchlistDetails()
      .then((map) => {
        if (!cancelled) {
          setDetailsMap(map);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDetailsMap({});
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { detailsMap, isLoading };
}

export function useMediaDetailsById(id: number): {
  details: MediaDetails | null;
  detailsMap: WatchlistDetailsMap | null;
  isLoading: boolean;
} {
  const { detailsMap, isLoading } = useWatchlistDetails(id > 0);
  const details = detailsMap ? detailsMap[String(id)] || null : null;
  return { details, detailsMap, isLoading };
}
