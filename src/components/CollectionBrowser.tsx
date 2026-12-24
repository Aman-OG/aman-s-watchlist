import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Clock,
  Dices,
  Heart,
  RotateCcw,
  Search,
  SlidersHorizontal,
  SortDesc,
  Sparkles,
  Star,
  Tv,
  X,
} from "lucide-react";
import { useWatchlist } from "@/hooks/useWatchlist";
import { loadWatchlistDetails } from "@/hooks/useWatchlistDetails";
import { MediaCard } from "@/components/MediaCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MediaItem } from "@/types";
import { cn } from "@/lib/utils";

type SortOption =
  | "title-asc"
  | "title-desc"
  | "rating-desc"
  | "rating-asc"
  | "tmdbRating-desc"
  | "year-desc"
  | "year-asc"
  | "runtime-asc"
  | "runtime-desc"
  | "episodes-asc"
  | "episodes-desc";

type LengthBucket = "any" | "quick" | "medium" | "epic";

interface FilterState {
  search: string;
  sort: SortOption;
  genres: string[];
  status: string | null;
  network: string | null;
  country: string | null;
  decade: string | null;
  favoritesOnly: boolean;
}

const DEFAULT_FILTERS: FilterState = {
  search: "",
  sort: "title-asc",
  genres: [],
  status: null,
  network: null,
  country: null,
  decade: null,
  favoritesOnly: false,
};

const STATUS_LABELS: Record<string, string> = {
  completed: "Completed",
  ongoing: "Ongoing",
  watching: "Watching",
  plan_to_watch: "Plan to Watch",
  dropped: "Dropped",
  cancelled: "Cancelled",
  "Not completed": "Not Completed",
};

function formatStatus(status: string) {
  return STATUS_LABELS[status] || status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDuration(minutes?: number) {
  if (!minutes || minutes <= 0) return "—";
  const hrs = Math.round(minutes / 60);
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const rem = hrs % 24;
    return rem > 0 ? `${days}d ${rem}h` : `${days}d`;
  }
  return `${hrs}h`;
}

function readStoredFilters(key: string): FilterState {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return DEFAULT_FILTERS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FILTERS, ...parsed, genres: Array.isArray(parsed.genres) ? parsed.genres : [] };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export function CollectionBrowser({
  type,
  title,
  subtitle,
  searchPlaceholder,
}: {
  type: "series" | "anime";
  title: string;
  subtitle: string;
  searchPlaceholder: string;
}) {
  const storageKey = `vault_filters_${type}`;
  const allWatchlist = useWatchlist();
  const [location] = useLocation();

  const [filters, setFilters] = useState<FilterState>(() => readStoredFilters(storageKey));
  const [showFilters, setShowFilters] = useState(() => {
    const f = readStoredFilters(storageKey);
    return Boolean(f.genres.length || f.status || f.network || f.country || f.decade || f.favoritesOnly);
  });

  // Randomizer state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickGenre, setPickGenre] = useState<string>("any");
  const [pickLength, setPickLength] = useState<LengthBucket>("any");
  const [pickMinRating, setPickMinRating] = useState<string>("any");
  const [pickedItem, setPickedItem] = useState<MediaItem | null>(null);
  const [pickedSynopsis, setPickedSynopsis] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(filters));
    } catch {
      // ignore storage errors
    }
  }, [filters, storageKey]);

  const collection = useMemo(
    () => allWatchlist.filter((item) => item.type === type),
    [allWatchlist, type]
  );

  // Build facet options from this collection
  const facets = useMemo(() => {
    const countMap = (extractor: (item: MediaItem) => string[] | undefined) => {
      const m = new Map<string, number>();
      for (const item of collection) {
        for (const val of new Set(extractor(item) || [])) {
          if (val) m.set(val, (m.get(val) || 0) + 1);
        }
      }
      return Array.from(m.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([value, count]) => ({ value, count }));
    };

    const genres = countMap((i) => i.genres);
    const statuses = countMap((i) => (i.status ? [i.status] : []));
    const networks = countMap((i) => i.networks).slice(0, 12);
    const countries = countMap((i) => i.countries).slice(0, 10);
    const decades = countMap((i) => [`${Math.floor(i.year / 10) * 10}s`]).sort((a, b) =>
      a.value.localeCompare(b.value)
    );

    return { genres, statuses, networks, countries, decades };
  }, [collection]);

  const activeFilterCount =
    filters.genres.length +
    (filters.status ? 1 : 0) +
    (filters.network ? 1 : 0) +
    (filters.country ? 1 : 0) +
    (filters.decade ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0);

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = collection.filter((item) => {
      if (q) {
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchGenre = item.genres.some((g) => g.toLowerCase().includes(q));
        const matchNetwork = (item.networks || []).some((n) => n.toLowerCase().includes(q));
        if (!matchTitle && !matchGenre && !matchNetwork) return false;
      }
      if (filters.favoritesOnly && !item.favorite) return false;
      if (filters.status && item.status !== filters.status) return false;
      if (filters.network && !(item.networks || []).includes(filters.network)) return false;
      if (filters.country && !(item.countries || []).includes(filters.country)) return false;
      if (filters.decade && `${Math.floor(item.year / 10) * 10}s` !== filters.decade) return false;
      if (filters.genres.length > 0 && !filters.genres.every((g) => item.genres.includes(g))) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (filters.sort) {
        case "title-asc":
          return a.title.localeCompare(b.title);
        case "title-desc":
          return b.title.localeCompare(a.title);
        case "rating-desc":
          return (b.rating || 0) - (a.rating || 0) || a.title.localeCompare(b.title);
        case "rating-asc":
          return (a.rating || 0) - (b.rating || 0) || a.title.localeCompare(b.title);
        case "tmdbRating-desc":
          return (b.tmdbRating || 0) - (a.tmdbRating || 0) || a.title.localeCompare(b.title);
        case "year-desc":
          return b.year - a.year || a.title.localeCompare(b.title);
        case "year-asc":
          return a.year - b.year || a.title.localeCompare(b.title);
        case "runtime-asc":
          return (a.runtime || Number.MAX_SAFE_INTEGER) - (b.runtime || Number.MAX_SAFE_INTEGER);
        case "runtime-desc":
          return (b.runtime || 0) - (a.runtime || 0);
        case "episodes-asc":
          return (a.episodes || Number.MAX_SAFE_INTEGER) - (b.episodes || Number.MAX_SAFE_INTEGER);
        case "episodes-desc":
          return (b.episodes || 0) - (a.episodes || 0);
        default:
          return 0;
      }
    });
    return sorted;
  }, [collection, filters]);

  const toggleGenre = (genre: string) => {
    setFilters((prev) => ({
      ...prev,
      genres: prev.genres.includes(genre)
        ? prev.genres.filter((g) => g !== genre)
        : [...prev.genres, genre],
    }));
  };

  const resetAllFilters = () => {
    setFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
  };

  // Randomizer matching pool
  const pickerPool = useMemo(() => {
    return collection.filter((item) => {
      if (pickGenre !== "any" && !item.genres.includes(pickGenre)) return false;
      const hrs = (item.runtime || 0) / 60;
      if (pickLength === "quick" && (hrs <= 0 || hrs >= 15)) return false;
      if (pickLength === "medium" && (hrs < 15 || hrs > 40)) return false;
      if (pickLength === "epic" && hrs <= 40) return false;
      if (pickMinRating !== "any" && (item.rating || 0) < Number(pickMinRating)) return false;
      return true;
    });
  }, [collection, pickGenre, pickLength, pickMinRating]);

  const spinRandom = (avoidId?: number) => {
    if (pickerPool.length === 0) {
      setPickedItem(null);
      setPickedSynopsis(null);
      return;
    }
    const candidates =
      pickerPool.length > 1 && avoidId ? pickerPool.filter((i) => i.id !== avoidId) : pickerPool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setPickedItem(chosen);
    setPickedSynopsis(null);
    loadWatchlistDetails()
      .then((map) => {
        setPickedSynopsis(map[String(chosen.id)]?.synopsis || null);
      })
      .catch(() => {
        setPickedSynopsis(null);
      });
  };

  const handleOpenPicker = () => {
    setPickerOpen(true);
    spinRandom();
  };

  const saveReferrer = () => {
    try {
      sessionStorage.setItem("mediaDetailReferrer", location);
      sessionStorage.setItem(`scrollPos_${location}`, String(window.scrollY));
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="container mx-auto px-4 py-12">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-4xl font-black mb-2 tracking-tight">{title}</h1>
          <p className="text-muted-foreground text-base md:text-lg max-w-2xl">{subtitle}</p>
        </div>

        <Button
          onClick={handleOpenPicker}
          className="w-fit bg-ring text-zinc-950 hover:bg-ring/90 font-bold shadow-lg shadow-ring/15"
        >
          <Dices className="w-4 h-4 mr-2" />
          Pick One For Me
        </Button>
      </div>

      {/* Search, Filters toggle & Sort bar */}
      <div className="mb-4 rounded-2xl border border-border/70 bg-card/70 p-4 backdrop-blur-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder={searchPlaceholder}
              className="pl-10 pr-9 h-11 bg-background/70 border-border/60"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, search: "" }))}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2.5">
            <Button
              type="button"
              variant={showFilters || activeFilterCount > 0 ? "secondary" : "outline"}
              onClick={() => setShowFilters((s) => !s)}
              className={cn(
                "h-11 px-4 font-semibold shrink-0",
                activeFilterCount > 0 && "border-ring/50 bg-ring/15 text-ring hover:bg-ring/20"
              )}
            >
              <SlidersHorizontal className="w-4 h-4 mr-2" />
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ring px-1.5 text-[11px] font-black text-zinc-950">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown
                className={cn("w-4 h-4 ml-1.5 transition-transform", showFilters && "rotate-180")}
              />
            </Button>

            <div className="w-full sm:w-56">
              <Select
                value={filters.sort}
                onValueChange={(v) => setFilters((prev) => ({ ...prev, sort: v as SortOption }))}
              >
                <SelectTrigger className="h-11 bg-background/70 border-border/60">
                  <SortDesc className="w-4 h-4 mr-2 shrink-0 text-ring" />
                  <SelectValue placeholder="Sort By" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="title-asc">Title (A–Z)</SelectItem>
                  <SelectItem value="title-desc">Title (Z–A)</SelectItem>
                  <SelectItem value="rating-desc">Your Rating (High–Low)</SelectItem>
                  <SelectItem value="rating-asc">Your Rating (Low–High)</SelectItem>
                  <SelectItem value="tmdbRating-desc">TMDB Rating (Highest)</SelectItem>
                  <SelectItem value="year-desc">Year (Newest First)</SelectItem>
                  <SelectItem value="year-asc">Year (Oldest First)</SelectItem>
                  <SelectItem value="runtime-asc">Watch Time (Quickest)</SelectItem>
                  <SelectItem value="runtime-desc">Watch Time (Longest)</SelectItem>
                  <SelectItem value="episodes-asc">Episodes (Fewest)</SelectItem>
                  <SelectItem value="episodes-desc">Episodes (Most)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Expandable Filter Pills */}
        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="pt-4 border-t border-border/60 space-y-4">
                {/* Favorites + Status + Decade */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                      Status
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFilters((prev) => ({ ...prev, favoritesOnly: !prev.favoritesOnly }))
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                          filters.favoritesOnly
                            ? "border-rose-500/60 bg-rose-500/15 text-rose-400"
                            : "border-border/70 bg-background/50 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Heart className={cn("w-3 h-3", filters.favoritesOnly && "fill-current")} />
                        Favorites
                      </button>
                      {facets.statuses.map((st) => {
                        const active = filters.status === st.value;
                        return (
                          <button
                            key={st.value}
                            type="button"
                            onClick={() =>
                              setFilters((prev) => ({
                                ...prev,
                                status: prev.status === st.value ? null : st.value,
                              }))
                            }
                            className={cn(
                              "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                              active
                                ? "border-ring bg-ring text-zinc-950"
                                : "border-border/70 bg-background/50 text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {formatStatus(st.value)}{" "}
                            <span className="opacity-65 tabular-nums">{st.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                      Decade
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {facets.decades.map((dec) => {
                        const active = filters.decade === dec.value;
                        return (
                          <button
                            key={dec.value}
                            type="button"
                            onClick={() =>
                              setFilters((prev) => ({
                                ...prev,
                                decade: prev.decade === dec.value ? null : dec.value,
                              }))
                            }
                            className={cn(
                              "rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                              active
                                ? "border-ring bg-ring text-zinc-950"
                                : "border-border/70 bg-background/50 text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {dec.value} <span className="opacity-65">{dec.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Genre pills */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                    Genres <span className="font-normal normal-case">(combine multiple)</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {facets.genres.map((g) => {
                      const active = filters.genres.includes(g.value);
                      return (
                        <button
                          key={g.value}
                          type="button"
                          onClick={() => toggleGenre(g.value)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                            active
                              ? "border-ring bg-ring text-zinc-950"
                              : "border-border/70 bg-background/50 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {g.value} <span className="opacity-65 tabular-nums">{g.count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Networks & Countries */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {facets.networks.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                        Network
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {facets.networks.map((n) => {
                          const active = filters.network === n.value;
                          return (
                            <button
                              key={n.value}
                              type="button"
                              onClick={() =>
                                setFilters((prev) => ({
                                  ...prev,
                                  network: prev.network === n.value ? null : n.value,
                                }))
                              }
                              className={cn(
                                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                                active
                                  ? "border-ring bg-ring text-zinc-950"
                                  : "border-border/70 bg-background/50 text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {n.value} <span className="opacity-65 tabular-nums">{n.count}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {facets.countries.length > 1 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                        Country
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {facets.countries.map((c) => {
                          const active = filters.country === c.value;
                          return (
                            <button
                              key={c.value}
                              type="button"
                              onClick={() =>
                                setFilters((prev) => ({
                                  ...prev,
                                  country: prev.country === c.value ? null : c.value,
                                }))
                              }
                              className={cn(
                                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                                active
                                  ? "border-ring bg-ring text-zinc-950"
                                  : "border-border/70 bg-background/50 text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {c.value} <span className="opacity-65 tabular-nums">{c.count}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Results count & reset */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p className="tabular-nums">
          Showing <span className="font-bold text-foreground">{filtered.length}</span> of{" "}
          {collection.length} {type === "anime" ? "anime" : "series"}
        </p>

        {(activeFilterCount > 0 || filters.search) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetAllFilters}
            className="h-8 text-xs font-semibold text-ring hover:text-ring"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Reset filters
          </Button>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
        {filtered.length === 0 ? (
          <div className="col-span-full py-20 text-center">
            <Search className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
            <h3 className="text-xl font-bold mb-2 text-foreground">No matches found</h3>
            <p className="text-muted-foreground mb-5">Try loosening your search or filter pills.</p>
            <Button variant="outline" onClick={resetAllFilters}>
              Clear all filters
            </Button>
          </div>
        ) : (
          filtered.map((item, i) => <MediaCard key={item.id} item={item} index={Math.min(i, 12)} />)
        )}
      </div>

      {/* "Pick One For Me" Randomizer Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-2xl border-border/70 bg-card p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-2">
            <DialogTitle className="flex items-center gap-2 text-xl font-black">
              <Dices className="w-5 h-5 text-ring" />
              Pick One For Me
            </DialogTitle>
            <DialogDescription>
              Filter by mood, binge length, or rating and let the vault choose.
            </DialogDescription>
          </DialogHeader>

          {/* Picker filters */}
          <div className="px-6 pb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select value={pickGenre} onValueChange={setPickGenre}>
              <SelectTrigger className="bg-background/70">
                <SelectValue placeholder="Mood / Genre" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any Genre</SelectItem>
                {facets.genres.map((g) => (
                  <SelectItem key={g.value} value={g.value}>
                    {g.value} ({g.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={pickLength} onValueChange={(v) => setPickLength(v as LengthBucket)}>
              <SelectTrigger className="bg-background/70">
                <SelectValue placeholder="Length" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any Length</SelectItem>
                <SelectItem value="quick">Quick Binge (&lt; 15 hrs)</SelectItem>
                <SelectItem value="medium">Medium (15–40 hrs)</SelectItem>
                <SelectItem value="epic">Epic (40+ hrs)</SelectItem>
              </SelectContent>
            </Select>

            <Select value={pickMinRating} onValueChange={setPickMinRating}>
              <SelectTrigger className="bg-background/70">
                <SelectValue placeholder="Min Rating" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any Rating</SelectItem>
                <SelectItem value="8">8.0+ Rated</SelectItem>
                <SelectItem value="8.5">8.5+ Masterpiece</SelectItem>
                <SelectItem value="9">9.0+ All-Time Greats</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Revealed Pick */}
          <div className="relative min-h-[250px] border-t border-border/60 bg-background/70 overflow-hidden">
            {pickedItem ? (
              <>
                {(pickedItem.banner || pickedItem.poster) && (
                  <img
                    src={pickedItem.banner || pickedItem.poster}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/60" />

                <motion.div
                  key={pickedItem.id}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className="relative z-10 flex flex-col sm:flex-row gap-5 p-6"
                >
                  <div className="w-32 sm:w-36 shrink-0 mx-auto sm:mx-0 aspect-[2/3] overflow-hidden rounded-xl border border-border/70 shadow-xl bg-muted">
                    {pickedItem.poster && (
                      <img
                        src={pickedItem.poster}
                        alt={pickedItem.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  <div className="flex-1 space-y-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Badge className="bg-ring text-zinc-950 font-bold text-[10px] uppercase tracking-wider">
                          <Sparkles className="w-3 h-3 mr-1" />
                          Vault Pick
                        </Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {pickerPool.length} matching {pickerPool.length === 1 ? "title" : "titles"}
                        </span>
                      </div>
                      <h3 className="text-2xl font-black leading-tight text-foreground">
                        {pickedItem.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1 text-ring text-sm font-bold">
                        <Star className="w-4 h-4 fill-ring" />
                        {pickedItem.rating.toFixed(1)}
                      </span>
                      <span>{pickedItem.year}</span>
                      {pickedItem.episodes ? (
                        <span className="inline-flex items-center gap-1">
                          <Tv className="w-3.5 h-3.5" />
                          {pickedItem.episodes} ep
                        </span>
                      ) : null}
                      {pickedItem.runtime ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDuration(pickedItem.runtime)}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {pickedItem.genres.slice(0, 4).map((g) => (
                        <Badge key={g} variant="secondary" className="text-[11px]">
                          {g}
                        </Badge>
                      ))}
                    </div>

                    {pickedSynopsis && (
                      <p className="text-xs sm:text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                        {pickedSynopsis}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2.5 pt-2">
                      <Link
                        href={`/media/${pickedItem.id}`}
                        onClick={() => {
                          saveReferrer();
                          setPickerOpen(false);
                        }}
                      >
                        <Button className="bg-ring text-zinc-950 hover:bg-ring/90 font-bold">
                          View Details
                        </Button>
                      </Link>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => spinRandom(pickedItem.id)}
                        disabled={pickerPool.length <= 1}
                      >
                        <Dices className="w-4 h-4 mr-2" />
                        Spin Again
                      </Button>
                    </div>
                  </div>
                </motion.div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center p-10 text-center space-y-3">
                <p className="text-base font-bold text-foreground">No titles match those filters</p>
                <p className="text-xs text-muted-foreground">
                  Try widening your genre, length, or minimum rating.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPickGenre("any");
                    setPickLength("any");
                    setPickMinRating("any");
                  }}
                >
                  Reset & Spin
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
