import { useMemo } from "react";
import watchlistData from "../../data/watchlist.json";
import { useWatchlistDetails } from "@/hooks/useWatchlistDetails";
import type { MediaItem } from "@/types";

export const allItems = watchlistData as MediaItem[];

export interface RankedPerson {
  id: number;
  name: string;
  profile_path: string | null;
  count: number;
  episodes: number;
  titles: { id: number; title: string; year: number }[];
}

export interface ComparisonItem {
  id: number;
  title: string;
  year: number;
  poster: string;
  type: MediaItem["type"];
  userRating: number;
  tmdbRating: number;
  diff: number; // userRating - tmdbRating
}

export interface BreakdownRow {
  label: string;
  count: number;
  percentage: number;
  avgRating?: number;
  hours?: number;
}

export interface RichStats {
  // Core counts
  totalItems: number;
  totalSeries: number;
  totalAnime: number;
  totalMovies: number;
  totalFavorites: number;
  totalCompleted: number;
  completionRate: number;

  // Watch time (derived from pre-populated TMDB runtimes)
  totalMinutes: number;
  totalHours: number;
  totalDays: number;
  totalWeeks: number;
  totalMonths: number;
  totalYears: number;
  timeBreakdown: {
    years: number;
    months: number;
    days: number;
    hours: number;
    minutes: number;
  };
  seriesHours: number;
  animeHours: number;
  totalEpisodes: number;
  totalSeasons: number;
  avgEpisodeRuntime: number;
  avgShowHours: number;
  fallbackRuntimeCount: number;

  // Ratings
  avgRating: number;
  medianRating: number;
  avgTmdbRating: number | null;
  ratingDelta: number | null;
  seriesAvgRating: number;
  animeAvgRating: number;
  highestRated: MediaItem | null;
  lowestRated: MediaItem | null;
  ratingDistribution: { range: string; count: number }[];
  topRated: MediaItem[];
  higherThanTmdb: ComparisonItem[];
  lowerThanTmdb: ComparisonItem[];

  // Breakdowns
  typeBreakdown: { type: string; key: string; count: number; percentage: number; hours: number; avgRating: number }[];
  statusBreakdown: BreakdownRow[];
  genreBreakdown: BreakdownRow[];
  countryBreakdown: BreakdownRow[];
  languageBreakdown: BreakdownRow[];
  networkBreakdown: BreakdownRow[];
  decadeBreakdown: { decade: string; count: number; percentage: number; avgRating: number; hours: number }[];
  yearBreakdown: { year: number; count: number; hours: number }[];

  // Diversity totals
  uniqueGenres: number;
  uniqueCountries: number;
  uniqueLanguages: number;
  uniqueNetworks: number;
  uniqueKeywords: number;
  highestRatedGenre: BreakdownRow | null;

  // People & themes
  topCast: RankedPerson[];
  topCreators: RankedPerson[];
  topDirectors: RankedPerson[];
  topKeywords: { keyword: string; count: number }[];

  // Milestones / highlights
  longestShow: MediaItem | null;
  shortestCompleted: MediaItem | null;
  mostEpisodesShow: MediaItem | null;
  mostSeasonsShow: MediaItem | null;
  oldestShow: MediaItem | null;
  newestShow: MediaItem | null;
  peakYear: { year: number; count: number } | null;
  peakDecade: { decade: string; count: number; percentage: number } | null;
}

const STATUS_LABELS: Record<string, string> = {
  completed: "Completed",
  ongoing: "Ongoing",
  watching: "Watching",
  plan_to_watch: "Plan to Watch",
  dropped: "Dropped",
  cancelled: "Cancelled",
  "Not completed": "Not Completed",
};

const TYPE_LABELS: Record<string, string> = {
  series: "Series",
  anime: "Anime",
  movie: "Movies",
};

const KEYWORD_STOPWORDS = new Set([
  "miniseries",
  "mini series",
  "based on novel or book",
  "tv movie",
]);

function normalizeStatus(status?: string): string {
  if (!status) return "Unknown";
  return STATUS_LABELS[status] || status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getMedian(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function decomposeMinutes(totalMinutes: number) {
  let remaining = Math.max(0, Math.round(totalMinutes));
  const MIN_PER_YEAR = 365.25 * 24 * 60;
  const MIN_PER_MONTH = 30.4375 * 24 * 60;
  const MIN_PER_DAY = 24 * 60;

  const years = Math.floor(remaining / MIN_PER_YEAR);
  remaining -= Math.floor(years * MIN_PER_YEAR);
  const months = Math.floor(remaining / MIN_PER_MONTH);
  remaining -= Math.floor(months * MIN_PER_MONTH);
  const days = Math.floor(remaining / MIN_PER_DAY);
  remaining -= days * MIN_PER_DAY;
  const hours = Math.floor(remaining / 60);
  const minutes = remaining % 60;

  return { years, months, days, hours, minutes };
}

function computeStats(items: MediaItem[]): RichStats {
  const totalItems = items.length;
  const seriesItems = items.filter((i) => i.type === "series");
  const animeItems = items.filter((i) => i.type === "anime");
  const totalMovies = items.filter((i) => i.type === "movie").length;
  const totalFavorites = items.filter((i) => i.favorite).length;
  const totalCompleted = items.filter((i) => i.status?.toLowerCase() === "completed").length;
  const completionRate = totalItems > 0 ? (totalCompleted / totalItems) * 100 : 0;

  // Watch time calculations
  const totalMinutes = items.reduce((sum, i) => sum + (i.runtime || 0), 0);
  const totalHours = totalMinutes / 60;
  const totalDays = totalHours / 24;
  const totalWeeks = totalDays / 7;
  const totalMonths = totalDays / 30.4375;
  const totalYears = totalDays / 365.25;
  const seriesHours = seriesItems.reduce((sum, i) => sum + (i.runtime || 0), 0) / 60;
  const animeHours = animeItems.reduce((sum, i) => sum + (i.runtime || 0), 0) / 60;
  const totalEpisodes = items.reduce((sum, i) => sum + (i.episodes || 0), 0);
  const totalSeasons = items.reduce((sum, i) => sum + (i.seasons || 0), 0);
  const avgEpisodeRuntime = totalEpisodes > 0 ? totalMinutes / totalEpisodes : 0;
  const avgShowHours = totalItems > 0 ? totalHours / totalItems : 0;
  const fallbackRuntimeCount = items.filter((i) => i.runtimeSource === "fallback").length;

  // Ratings
  const ratedItems = items.filter((i) => typeof i.rating === "number" && i.rating > 0);
  const avgRating =
    ratedItems.length > 0 ? ratedItems.reduce((sum, i) => sum + i.rating, 0) / ratedItems.length : 0;
  const medianRating = getMedian(ratedItems.map((i) => i.rating));
  const seriesAvgRating =
    seriesItems.length > 0
      ? seriesItems.reduce((sum, i) => sum + (i.rating || 0), 0) / seriesItems.length
      : 0;
  const animeAvgRating =
    animeItems.length > 0
      ? animeItems.reduce((sum, i) => sum + (i.rating || 0), 0) / animeItems.length
      : 0;

  const sortedByRating = [...ratedItems].sort((a, b) => b.rating - a.rating);
  const highestRated = sortedByRating[0] || null;
  const lowestRated = sortedByRating[sortedByRating.length - 1] || null;
  const topRated = sortedByRating.slice(0, 10);

  // User rating vs TMDB rating (only shows with meaningful TMDB vote counts)
  const comparable = items
    .filter(
      (i) =>
        typeof i.rating === "number" &&
        i.rating > 0 &&
        typeof i.tmdbRating === "number" &&
        i.tmdbRating > 0 &&
        (i.voteCount || 0) >= 25
    )
    .map<ComparisonItem>((i) => ({
      id: i.id,
      title: i.title,
      year: i.year,
      poster: i.poster,
      type: i.type,
      userRating: i.rating,
      tmdbRating: i.tmdbRating!,
      diff: Number((i.rating - i.tmdbRating!).toFixed(2)),
    }));

  const avgTmdbRating =
    comparable.length > 0
      ? comparable.reduce((sum, i) => sum + i.tmdbRating, 0) / comparable.length
      : null;
  const avgUserComparable =
    comparable.length > 0
      ? comparable.reduce((sum, i) => sum + i.userRating, 0) / comparable.length
      : null;
  const ratingDelta =
    avgTmdbRating !== null && avgUserComparable !== null ? avgUserComparable - avgTmdbRating : null;

  const higherThanTmdb = [...comparable]
    .filter((i) => i.diff > 0)
    .sort((a, b) => b.diff - a.diff)
    .slice(0, 5);
  const lowerThanTmdb = [...comparable]
    .filter((i) => i.diff < 0)
    .sort((a, b) => a.diff - b.diff)
    .slice(0, 5);

  // Fine-grained rating distribution tuned for 6.0–10.0 scale
  const buckets = [
    { range: "< 7.0", test: (r: number) => r < 7.0 },
    { range: "7.0–7.4", test: (r: number) => r >= 7.0 && r < 7.5 },
    { range: "7.5–7.9", test: (r: number) => r >= 7.5 && r < 8.0 },
    { range: "8.0–8.4", test: (r: number) => r >= 8.0 && r < 8.5 },
    { range: "8.5–8.9", test: (r: number) => r >= 8.5 && r < 9.0 },
    { range: "9.0–9.4", test: (r: number) => r >= 9.0 && r < 9.5 },
    { range: "9.5+", test: (r: number) => r >= 9.5 },
  ];
  const ratingDistribution = buckets.map((b) => ({
    range: b.range,
    count: ratedItems.filter((i) => b.test(i.rating)).length,
  }));

  // Type breakdown
  const typeMap = new Map<string, MediaItem[]>();
  for (const item of items) {
    const arr = typeMap.get(item.type) || [];
    arr.push(item);
    typeMap.set(item.type, arr);
  }
  const typeBreakdown = Array.from(typeMap.entries())
    .map(([key, list]) => ({
      key,
      type: TYPE_LABELS[key] || key,
      count: list.length,
      percentage: totalItems > 0 ? (list.length / totalItems) * 100 : 0,
      hours: Math.round(list.reduce((s, i) => s + (i.runtime || 0), 0) / 60),
      avgRating:
        list.length > 0 ? list.reduce((s, i) => s + (i.rating || 0), 0) / list.length : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Status breakdown
  const statusMap = new Map<string, number>();
  for (const item of items) {
    const label = normalizeStatus(item.status);
    statusMap.set(label, (statusMap.get(label) || 0) + 1);
  }
  const statusBreakdown: BreakdownRow[] = Array.from(statusMap.entries())
    .map(([label, count]) => ({
      label,
      count,
      percentage: totalItems > 0 ? (count / totalItems) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Generic breakdown helper with avg rating and watch hours
  const buildBreakdown = (extractor: (item: MediaItem) => string[] | undefined): BreakdownRow[] => {
    const map = new Map<string, { count: number; ratingSum: number; ratedCount: number; minutes: number }>();
    for (const item of items) {
      const vals = [...new Set(extractor(item) || [])];
      for (const raw of vals) {
        if (!raw) continue;
        const entry = map.get(raw) || { count: 0, ratingSum: 0, ratedCount: 0, minutes: 0 };
        entry.count += 1;
        if (item.rating > 0) {
          entry.ratingSum += item.rating;
          entry.ratedCount += 1;
        }
        entry.minutes += item.runtime || 0;
        map.set(raw, entry);
      }
    }
    return Array.from(map.entries())
      .map(([label, d]) => ({
        label,
        count: d.count,
        percentage: totalItems > 0 ? (d.count / totalItems) * 100 : 0,
        avgRating: d.ratedCount > 0 ? d.ratingSum / d.ratedCount : 0,
        hours: Math.round(d.minutes / 60),
      }))
      .sort((a, b) => b.count - a.count || (b.avgRating || 0) - (a.avgRating || 0));
  };

  const genreBreakdown = buildBreakdown((i) => i.genres);
  const countryBreakdown = buildBreakdown((i) => i.countries);
  const languageBreakdown = buildBreakdown((i) => i.languages);
  const networkBreakdown = buildBreakdown((i) => i.networks);

  const highestRatedGenre =
    [...genreBreakdown]
      .filter((g) => g.count >= 4 && typeof g.avgRating === "number")
      .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0))[0] || null;

  // Decades
  const decadeMap = new Map<number, { count: number; ratingSum: number; minutes: number }>();
  for (const item of items) {
    const dec = Math.floor(item.year / 10) * 10;
    const entry = decadeMap.get(dec) || { count: 0, ratingSum: 0, minutes: 0 };
    entry.count += 1;
    entry.ratingSum += item.rating || 0;
    entry.minutes += item.runtime || 0;
    decadeMap.set(dec, entry);
  }
  const decadeBreakdown = Array.from(decadeMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([dec, d]) => ({
      decade: `${dec}s`,
      count: d.count,
      percentage: totalItems > 0 ? (d.count / totalItems) * 100 : 0,
      avgRating: d.count > 0 ? d.ratingSum / d.count : 0,
      hours: Math.round(d.minutes / 60),
    }));

  const peakDecade =
    [...decadeBreakdown].sort((a, b) => b.count - a.count)[0] || null;

  // Release years
  const yearMap = new Map<number, { count: number; minutes: number }>();
  for (const item of items) {
    const entry = yearMap.get(item.year) || { count: 0, minutes: 0 };
    entry.count += 1;
    entry.minutes += item.runtime || 0;
    yearMap.set(item.year, entry);
  }
  const yearBreakdown = Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, d]) => ({
      year,
      count: d.count,
      hours: Math.round(d.minutes / 60),
    }));

  const peakYear =
    [...yearBreakdown].sort((a, b) => b.count - a.count || b.year - a.year)[0] || null;

  // Rank people across shows
  const rankPeople = (
    extractor: (item: MediaItem) => { id: number; name: string; profile_path: string | null; episodeCount?: number }[] | undefined
  ): RankedPerson[] => {
    const map = new Map<number, RankedPerson>();
    for (const item of items) {
      const seen = new Set<number>();
      for (const person of extractor(item) || []) {
        if (!person?.id || seen.has(person.id)) continue;
        seen.add(person.id);
        const existing = map.get(person.id);
        if (existing) {
          existing.count += 1;
          existing.episodes += person.episodeCount || 0;
          existing.titles.push({ id: item.id, title: item.title, year: item.year });
          if (!existing.profile_path && person.profile_path) {
            existing.profile_path = person.profile_path;
          }
        } else {
          map.set(person.id, {
            id: person.id,
            name: person.name,
            profile_path: person.profile_path || null,
            count: 1,
            episodes: person.episodeCount || 0,
            titles: [{ id: item.id, title: item.title, year: item.year }],
          });
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count || b.episodes - a.episodes || a.name.localeCompare(b.name))
      .slice(0, 16);
  };

  const topCast = rankPeople((i) => (i.type === "anime" ? undefined : i.cast));
  const topCreators = rankPeople((i) => i.creators);
  const topDirectors = rankPeople((i) => i.directors);

  // Keywords / taste fingerprint
  const keywordMap = new Map<string, number>();
  for (const item of items) {
    const seen = new Set<string>();
    for (const raw of item.keywords || []) {
      const kw = raw.trim().toLowerCase();
      if (!kw || KEYWORD_STOPWORDS.has(kw) || seen.has(kw)) continue;
      seen.add(kw);
      keywordMap.set(kw, (keywordMap.get(kw) || 0) + 1);
    }
  }
  const topKeywords = Array.from(keywordMap.entries())
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword));

  // Milestones
  const withRuntime = items.filter((i) => (i.runtime || 0) > 0);
  const longestShow =
    [...withRuntime].sort((a, b) => (b.runtime || 0) - (a.runtime || 0))[0] || null;
  const shortestCompleted =
    [...withRuntime]
      .filter((i) => i.status?.toLowerCase() === "completed")
      .sort((a, b) => (a.runtime || 0) - (b.runtime || 0))[0] || null;
  const mostEpisodesShow =
    [...items].filter((i) => (i.episodes || 0) > 0).sort((a, b) => (b.episodes || 0) - (a.episodes || 0))[0] ||
    null;
  const mostSeasonsShow =
    [...items].filter((i) => (i.seasons || 0) > 0).sort((a, b) => (b.seasons || 0) - (a.seasons || 0))[0] ||
    null;
  const sortedByYear = [...items].sort((a, b) => a.year - b.year);
  const oldestShow = sortedByYear[0] || null;
  const newestShow = sortedByYear[sortedByYear.length - 1] || null;

  return {
    totalItems,
    totalSeries: seriesItems.length,
    totalAnime: animeItems.length,
    totalMovies,
    totalFavorites,
    totalCompleted,
    completionRate,
    totalMinutes,
    totalHours,
    totalDays,
    totalWeeks,
    totalMonths,
    totalYears,
    timeBreakdown: decomposeMinutes(totalMinutes),
    seriesHours,
    animeHours,
    totalEpisodes,
    totalSeasons,
    avgEpisodeRuntime,
    avgShowHours,
    fallbackRuntimeCount,
    avgRating,
    medianRating,
    avgTmdbRating,
    ratingDelta,
    seriesAvgRating,
    animeAvgRating,
    highestRated,
    lowestRated,
    ratingDistribution,
    topRated,
    higherThanTmdb,
    lowerThanTmdb,
    typeBreakdown,
    statusBreakdown,
    genreBreakdown,
    countryBreakdown,
    languageBreakdown,
    networkBreakdown,
    decadeBreakdown,
    yearBreakdown,
    uniqueGenres: genreBreakdown.length,
    uniqueCountries: countryBreakdown.length,
    uniqueLanguages: languageBreakdown.length,
    uniqueNetworks: networkBreakdown.length,
    uniqueKeywords: topKeywords.length,
    highestRatedGenre,
    topCast,
    topCreators,
    topDirectors,
    topKeywords: topKeywords.slice(0, 32),
    longestShow,
    shortestCompleted,
    mostEpisodesShow,
    mostSeasonsShow,
    oldestShow,
    newestShow,
    peakYear,
    peakDecade,
  };
}

export function useRichStats(): { stats: RichStats | null; isLoading: boolean } {
  const { detailsMap, isLoading } = useWatchlistDetails(true);
  const stats = useMemo(() => {
    if (!detailsMap) return null;
    const merged: MediaItem[] = allItems.map((item) => ({
      ...item,
      ...(detailsMap[String(item.id)] || {}),
    }));
    return computeStats(merged);
  }, [detailsMap]);

  return { stats, isLoading };
}
