import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clapperboard,
  Clock,
  Film,
  Flame,
  Globe,
  Hourglass,
  Languages,
  Layers,
  ListChecks,
  Scale,
  Sparkles,
  Star,
  Tag,
  Trophy,
  Tv,
  Users,
} from "lucide-react";
import { useRichStats, type BreakdownRow, type RankedPerson } from "@/hooks/useStats";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const PIE_COLORS = [
  "hsl(45 100% 50%)",   // Vault Gold
  "hsl(217 75% 58%)",   // Cinema Blue
  "hsl(168 60% 42%)",   // Teal
  "hsl(25 90% 55%)",    // Amber Orange
  "hsl(0 72% 55%)",     // Crimson
  "hsl(265 60% 62%)",   // Violet
];

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.12 as const },
  transition: { duration: 0.45, ease: "easeOut" as const },
};

function saveStatsReferrer() {
  try {
    sessionStorage.setItem("mediaDetailReferrer", "/stats");
    sessionStorage.setItem("scrollPos_/stats", String(window.scrollY));
  } catch {
    // ignore storage errors
  }
}

function formatDurationShort(minutes: number): string {
  const hrs = Math.round(minutes / 60);
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const rem = hrs % 24;
    return rem > 0 ? `${days}d ${rem}h` : `${days}d`;
  }
  return `${hrs}h`;
}

function formatHeadlineTime(tb: { years: number; months: number; days: number; hours: number }) {
  const parts: string[] = [];
  if (tb.years > 0) parts.push(`${tb.years} ${tb.years === 1 ? "year" : "years"}`);
  if (tb.months > 0) parts.push(`${tb.months} ${tb.months === 1 ? "month" : "months"}`);
  if (tb.days > 0) parts.push(`${tb.days} ${tb.days === 1 ? "day" : "days"}`);
  if (parts.length < 3 && tb.hours > 0) parts.push(`${tb.hours} ${tb.hours === 1 ? "hour" : "hours"}`);
  return parts.join(", ") || "0 hours";
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; name?: string; payload?: Record<string, unknown> }>;
  label?: string | number;
  formatter?: (entry: Record<string, unknown>, value: number) => React.ReactNode;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const data = item.payload || {};
  const value = typeof item.value === "number" ? item.value : 0;

  return (
    <div className="rounded-lg border border-border/80 bg-popover/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
      {label !== undefined && label !== "" && (
        <p className="mb-1 font-bold text-foreground">{label}</p>
      )}
      {formatter ? (
        formatter(data, value)
      ) : (
        <p className="text-muted-foreground">
          <span className="font-bold text-ring">{value}</span> {item.name || "titles"}
        </p>
      )}
    </div>
  );
}

function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-lg border border-border/60 bg-background/60 p-0.5 text-xs">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-md px-2.5 py-1 font-semibold transition-colors",
            value === opt.value
              ? "bg-ring text-zinc-950 shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function RankedBarList({
  rows,
  maxValue,
  unit = "titles",
  showAvgRating = false,
  accentClass = "bg-ring",
}: {
  rows: BreakdownRow[];
  maxValue: number;
  unit?: string;
  showAvgRating?: boolean;
  accentClass?: string;
}) {
  return (
    <div className="space-y-3 pr-1">
      {rows.map((row) => {
        const widthPct = maxValue > 0 ? Math.max((row.count / maxValue) * 100, 4) : 0;
        return (
          <div key={row.label} className="group space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium text-foreground">{row.label}</span>
              <div className="flex shrink-0 items-center gap-2.5 text-xs tabular-nums">
                {showAvgRating && typeof row.avgRating === "number" && row.avgRating > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-muted-foreground">
                    <Star className="h-3 w-3 fill-ring/80 text-ring/80" />
                    {row.avgRating.toFixed(1)}
                  </span>
                )}
                <span className="font-bold text-foreground">{row.count}</span>
                <span className="w-9 text-right text-muted-foreground">
                  {row.percentage.toFixed(0)}%
                </span>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted/70">
              <div
                className={cn("h-full rounded-full transition-all duration-500", accentClass)}
                style={{ width: `${widthPct}%` }}
                title={`${row.label}: ${row.count} ${unit}${row.hours ? ` · ${row.hours.toLocaleString()} hrs` : ""}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PersonGrid({ people, roleLabel }: { people: RankedPerson[]; roleLabel: string }) {
  if (people.length === 0) {
    return <p className="text-sm text-muted-foreground">No {roleLabel.toLowerCase()} data available.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {people.slice(0, 12).map((person) => (
        <Popover key={person.id}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="group flex flex-col items-center rounded-xl border border-transparent bg-background/40 p-3 text-center transition-all hover:border-ring/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar className="mb-2.5 h-16 w-16 border-2 border-border/80 transition-colors group-hover:border-ring/70">
                <AvatarImage
                  src={person.profile_path ? `https://image.tmdb.org/t/p/w185${person.profile_path}` : undefined}
                  alt={person.name}
                  className="object-cover"
                />
                <AvatarFallback className="bg-muted text-xs font-bold text-foreground">
                  {getInitials(person.name)}
                </AvatarFallback>
              </Avatar>
              <p className="line-clamp-2 min-h-[2.25rem] text-xs font-semibold leading-snug text-foreground">
                {person.name}
              </p>
              <span className="mt-1.5 rounded-full bg-ring/12 px-2 py-0.5 text-[11px] font-bold text-ring tabular-nums">
                {person.count} {person.count === 1 ? "show" : "shows"}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="center" className="w-60 border-border/80 bg-popover/95 p-3 backdrop-blur-md">
            <p className="mb-1 text-sm font-bold text-foreground">{person.name}</p>
            <p className="mb-2.5 text-xs text-muted-foreground">
              {person.count} {person.count === 1 ? "title" : "titles"} in your vault
            </p>
            <div className="space-y-1">
              {person.titles.map((t) => (
                <Link
                  key={t.id}
                  href={`/media/${t.id}`}
                  onClick={saveStatsReferrer}
                  className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-ring"
                >
                  <span className="truncate">{t.title}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{t.year}</span>
                </Link>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      ))}
    </div>
  );
}

export default function Stats() {
  const { stats, isLoading } = useRichStats();

  const [compositionView, setCompositionView] = useState<"type" | "status">("type");
  const [genreSort, setGenreSort] = useState<"count" | "rating">("count");
  const [originTab, setOriginTab] = useState<"networks" | "languages">("networks");
  const [crewTab, setCrewTab] = useState<"creators" | "directors">("creators");

  const sortedGenres = useMemo(() => {
    if (!stats) return [];
    if (genreSort === "rating") {
      return [...stats.genreBreakdown]
        .filter((g) => g.count >= 3)
        .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
    }
    return stats.genreBreakdown;
  }, [stats, genreSort]);

  const compositionData = useMemo(() => {
    if (!stats) return [];
    if (compositionView === "status") {
      return stats.statusBreakdown.map((s) => ({
        name: s.label,
        value: s.count,
        percentage: s.percentage,
        meta: `${s.count} titles`,
      }));
    }
    return stats.typeBreakdown.map((t) => ({
      name: t.type,
      value: t.count,
      percentage: t.percentage,
      meta: `${t.hours.toLocaleString()} hrs · ★ ${t.avgRating.toFixed(2)}`,
    }));
  }, [compositionView, stats]);

  if (isLoading || !stats) {
    return (
      <div className="container mx-auto px-4 py-10 md:py-14 space-y-6 animate-pulse">
        <div className="h-12 w-72 rounded-xl bg-muted/60" />
        <div className="h-56 w-full rounded-2xl bg-muted/40" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-28 rounded-xl bg-muted/40" />
          <div className="h-28 rounded-xl bg-muted/40" />
          <div className="h-28 rounded-xl bg-muted/40" />
          <div className="h-28 rounded-xl bg-muted/40" />
        </div>
      </div>
    );
  }

  const heroBackdrop = stats.highestRated?.banner || stats.highestRated?.poster || "";
  const seriesTimeShare = stats.totalHours > 0 ? (stats.seriesHours / stats.totalHours) * 100 : 0;
  const animeTimeShare = stats.totalHours > 0 ? (stats.animeHours / stats.totalHours) * 100 : 0;
  const maxKeywordCount = stats.topKeywords[0]?.count || 1;
  const maxCountryCount = stats.countryBreakdown[0]?.count || 1;
  const maxGenreValue =
    genreSort === "rating"
      ? 10
      : sortedGenres[0]?.count || 1;
  const activeOriginRows = originTab === "networks" ? stats.networkBreakdown : stats.languageBreakdown;
  const maxOriginCount = activeOriginRows[0]?.count || 1;

  const watchTimeUnits = [
    { label: "Minutes", value: Math.round(stats.totalMinutes).toLocaleString() },
    { label: "Hours", value: Math.round(stats.totalHours).toLocaleString() },
    { label: "Days", value: stats.totalDays.toFixed(1) },
    { label: "Weeks", value: stats.totalWeeks.toFixed(1) },
    { label: "Months", value: stats.totalMonths.toFixed(2) },
    { label: "Years", value: stats.totalYears.toFixed(2) },
  ];

  const milestones = [
    stats.longestShow && {
      label: "Longest Watch",
      item: stats.longestShow,
      metric: `${formatDurationShort(stats.longestShow.runtime || 0)} · ${stats.longestShow.episodes} ep`,
      icon: <Hourglass className="h-4 w-4 text-ring" />,
    },
    stats.mostEpisodesShow && {
      label: "Most Episodes",
      item: stats.mostEpisodesShow,
      metric: `${stats.mostEpisodesShow.episodes} episodes`,
      icon: <ListChecks className="h-4 w-4 text-ring" />,
    },
    stats.mostSeasonsShow && {
      label: "Most Seasons",
      item: stats.mostSeasonsShow,
      metric: `${stats.mostSeasonsShow.seasons} seasons`,
      icon: <Layers className="h-4 w-4 text-ring" />,
    },
    stats.shortestCompleted && {
      label: "Quickest Binge",
      item: stats.shortestCompleted,
      metric: `${formatDurationShort(stats.shortestCompleted.runtime || 0)} · ${stats.shortestCompleted.episodes} ep`,
      icon: <Flame className="h-4 w-4 text-ring" />,
    },
    stats.oldestShow && {
      label: "Oldest Classic",
      item: stats.oldestShow,
      metric: `Premiered ${stats.oldestShow.year}`,
      icon: <Calendar className="h-4 w-4 text-ring" />,
    },
    stats.newestShow && {
      label: "Newest Entry",
      item: stats.newestShow,
      metric: `Premiered ${stats.newestShow.year}`,
      icon: <Sparkles className="h-4 w-4 text-ring" />,
    },
  ].filter(Boolean) as Array<{
    label: string;
    item: NonNullable<typeof stats.longestShow>;
    metric: string;
    icon: React.ReactNode;
  }>;

  return (
    <div className="container mx-auto px-4 py-10 md:py-14 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-ring/30 bg-ring/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-ring">
            <BarChart3 className="h-3.5 w-3.5" />
            Vault Telemetry
          </div>
          <h1 className="text-4xl font-black tracking-tight md:text-5xl lg:text-6xl">
            <span className="text-foreground">Vault </span>
            <span className="text-ring">Analytics</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
            Instant insights across {stats.totalItems} titles and{" "}
            {stats.totalEpisodes.toLocaleString()} episodes — pre-computed from your enriched
            watchlist archive.
          </p>
        </div>
      </motion.div>

      {/* Hero Total Watch Time Showcase */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.05 }}
        className="relative overflow-hidden rounded-2xl border border-ring/25 bg-card/70 shadow-xl backdrop-blur-md"
      >
        {heroBackdrop && (
          <img
            src={heroBackdrop}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.07] blur-sm"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-ring/10 via-transparent to-background/80" />

        <div className="relative z-10 p-6 md:p-8 lg:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ring">
                <Clock className="h-4 w-4" />
                Total Screen Time Reached
              </div>
              <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                {formatHeadlineTime(stats.timeBreakdown)}
              </h2>
              <p className="max-w-xl text-sm text-muted-foreground">
                Continuous viewing across{" "}
                <span className="font-semibold text-foreground">
                  {stats.totalEpisodes.toLocaleString()} episodes
                </span>{" "}
                and{" "}
                <span className="font-semibold text-foreground">
                  {stats.totalSeasons.toLocaleString()} seasons
                </span>{" "}
                · avg {Math.round(stats.avgEpisodeRuntime)} min/episode ·{" "}
                {Math.round(stats.avgShowHours)} hrs/title
                {stats.fallbackRuntimeCount > 0 ? ` (${stats.fallbackRuntimeCount} estimated)` : ""}
              </p>
            </div>

            {/* Series vs Anime watch time split */}
            <div className="w-full max-w-sm space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-foreground">
                  <Film className="h-3.5 w-3.5 text-ring" />
                  Series · {Math.round(stats.seriesHours).toLocaleString()}h ({seriesTimeShare.toFixed(0)}%)
                </span>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Tv className="h-3.5 w-3.5 text-blue-400" />
                  Anime · {Math.round(stats.animeHours).toLocaleString()}h ({animeTimeShare.toFixed(0)}%)
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted/70">
                <div
                  className="h-full bg-ring transition-all duration-700"
                  style={{ width: `${seriesTimeShare}%` }}
                />
                <div
                  className="h-full bg-blue-500 transition-all duration-700"
                  style={{ width: `${animeTimeShare}%` }}
                />
              </div>
            </div>
          </div>

          {/* 6-unit time conversion grid */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {watchTimeUnits.map((unit) => (
              <div
                key={unit.label}
                className="rounded-xl border border-border/60 bg-background/55 px-4 py-3.5 backdrop-blur-sm transition-colors hover:border-ring/40"
              >
                <p className="text-2xl font-black tracking-tight text-foreground tabular-nums md:text-3xl">
                  {unit.value}
                </p>
                <p className="mt-0.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                  {unit.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm transition-colors hover:border-ring/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Total Titles
            </CardTitle>
            <div className="rounded-lg bg-ring/12 p-2 text-ring">
              <Film className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black tabular-nums">{stats.totalItems}</div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {stats.totalSeries} Series · {stats.totalAnime} Anime · {stats.totalFavorites} Favorites
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm transition-colors hover:border-ring/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Average Rating
            </CardTitle>
            <div className="rounded-lg bg-ring/12 p-2 text-ring">
              <Star className="h-4 w-4 fill-ring" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black tabular-nums text-ring">
                {stats.avgRating.toFixed(2)}
              </span>
              <span className="text-xs font-medium text-muted-foreground">/ 10</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Median {stats.medianRating.toFixed(1)} · Series {stats.seriesAvgRating.toFixed(1)} · Anime{" "}
              {stats.animeAvgRating.toFixed(1)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm transition-colors hover:border-ring/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Completion Rate
            </CardTitle>
            <div className="rounded-lg bg-emerald-500/12 p-2 text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black tabular-nums">
                {stats.completionRate.toFixed(0)}%
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                {stats.totalCompleted}/{stats.totalItems}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/70">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${stats.completionRate}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm transition-colors hover:border-ring/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Global Footprint
            </CardTitle>
            <div className="rounded-lg bg-blue-500/12 p-2 text-blue-400">
              <Globe className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black tabular-nums">{stats.uniqueCountries}</span>
              <span className="text-xs font-medium text-muted-foreground">countries</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {stats.uniqueLanguages} Languages · {stats.uniqueNetworks} Networks ·{" "}
              {stats.uniqueGenres} Genres
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Ratings & Collection Composition */}
      <motion.div {...fadeUp} className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm lg:col-span-3">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Star className="h-5 w-5 text-ring" />
                Rating Distribution
              </CardTitle>
              <CardDescription>Granular breakdown of how you score out of 10</CardDescription>
            </div>
            {stats.highestRatedGenre && (
              <Badge variant="outline" className="border-ring/40 bg-ring/10 text-ring">
                Top genre: {stats.highestRatedGenre.label} ({stats.highestRatedGenre.avgRating?.toFixed(2)})
              </Badge>
            )}
          </CardHeader>
          <CardContent className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.ratingDistribution} margin={{ top: 12, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="range"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  cursor={{ fill: "hsl(var(--accent) / 0.5)" }}
                  content={
                    <ChartTooltip
                      formatter={(_, value) => (
                        <p className="text-muted-foreground">
                          <span className="font-bold text-ring">{value}</span>{" "}
                          {value === 1 ? "title" : "titles"}
                        </p>
                      )}
                    />
                  }
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {stats.ratingDistribution.map((entry, idx) => (
                    <Cell
                      key={entry.range}
                      fill={idx >= 4 ? "hsl(45 100% 50%)" : "hsl(45 80% 45% / 0.55)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm lg:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Vault Breakdown</CardTitle>
              <CardDescription>
                {compositionView === "type" ? "Series vs Anime share" : "Watch completion status"}
              </CardDescription>
            </div>
            <SegmentedToggle
              value={compositionView}
              onChange={setCompositionView}
              options={[
                { value: "type", label: "Type" },
                { value: "status", label: "Status" },
              ]}
            />
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <div className="relative h-[185px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={compositionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={4}
                    dataKey="value"
                    nameKey="name"
                    stroke="none"
                  >
                    {compositionData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    content={
                      <ChartTooltip
                        formatter={(d, value) => (
                          <div className="space-y-0.5 text-muted-foreground">
                            <p className="font-bold text-foreground">{String(d.name || "")}</p>
                            <p>
                              <span className="font-bold text-ring">{value}</span> titles (
                              {Number(d.percentage || 0).toFixed(0)}%)
                            </p>
                          </div>
                        )}
                      />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black tabular-nums">{stats.totalItems}</span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Titles
                </span>
              </div>
            </div>

            <div className="w-full space-y-2">
              {compositionData.map((entry, idx) => (
                <div
                  key={entry.name}
                  className="flex items-center justify-between gap-2 rounded-lg bg-background/45 px-3 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    <span className="truncate font-semibold text-foreground">{entry.name}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="hidden text-muted-foreground sm:inline">{entry.meta}</span>
                    <span className="font-bold text-foreground">{entry.percentage.toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Decades & Release Year Timeline */}
      <motion.div {...fadeUp} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-5 w-5 text-ring" />
                Across the Decades
              </CardTitle>
              <CardDescription>Distribution by premiere era</CardDescription>
            </div>
            {stats.peakDecade && (
              <Badge variant="outline" className="border-border/70 text-xs">
                Peak: {stats.peakDecade.decade} ({stats.peakDecade.count})
              </Badge>
            )}
          </CardHeader>
          <CardContent className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.decadeBreakdown} margin={{ top: 12, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="decade"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  cursor={{ fill: "hsl(var(--accent) / 0.5)" }}
                  content={
                    <ChartTooltip
                      formatter={(d, value) => (
                        <div className="space-y-0.5 text-muted-foreground">
                          <p>
                            <span className="font-bold text-ring">{value}</span> titles (
                            {Number(d.percentage || 0).toFixed(0)}%)
                          </p>
                          <p>Avg rating: {Number(d.avgRating || 0).toFixed(2)}</p>
                          <p>Screen time: {Number(d.hours || 0).toLocaleString()} hrs</p>
                        </div>
                      )}
                    />
                  }
                />
                <Bar dataKey="count" fill="hsl(217 75% 58%)" radius={[8, 8, 0, 0]} maxBarSize={64} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Flame className="h-5 w-5 text-ring" />
                Release Year Trend
              </CardTitle>
              <CardDescription>When your watched shows premiered</CardDescription>
            </div>
            {stats.peakYear && (
              <Badge variant="outline" className="border-ring/40 bg-ring/10 text-xs text-ring">
                Peak year: {stats.peakYear.year} ({stats.peakYear.count})
              </Badge>
            )}
          </CardHeader>
          <CardContent className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.yearBreakdown} margin={{ top: 12, right: 12, left: -16, bottom: 4 }}>
                <defs>
                  <linearGradient id="yearTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(45 100% 50%)" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="hsl(45 100% 50%)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="year"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  content={
                    <ChartTooltip
                      formatter={(d, value) => (
                        <div className="space-y-0.5 text-muted-foreground">
                          <p>
                            <span className="font-bold text-ring">{value}</span>{" "}
                            {value === 1 ? "title" : "titles"}
                          </p>
                          <p>Screen time: {Number(d.hours || 0).toLocaleString()} hrs</p>
                        </div>
                      )}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="hsl(45 100% 50%)"
                  strokeWidth={2.5}
                  fill="url(#yearTrendFill)"
                  activeDot={{ r: 5, fill: "hsl(45 100% 50%)" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Genres, Countries, Networks / Languages */}
      <motion.div {...fadeUp} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Tag className="h-5 w-5 text-ring" />
                Top Genres
              </CardTitle>
              <CardDescription>
                {genreSort === "count" ? "Most represented" : "Highest avg (min 3 titles)"}
              </CardDescription>
            </div>
            <SegmentedToggle
              value={genreSort}
              onChange={setGenreSort}
              options={[
                { value: "count", label: "Count" },
                { value: "rating", label: "Rating" },
              ]}
            />
          </CardHeader>
          <CardContent className="max-h-[380px] overflow-y-auto">
            {genreSort === "rating" ? (
              <div className="space-y-3 pr-1">
                {sortedGenres.slice(0, 15).map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{row.label}</span>
                      <div className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
                        <span className="text-muted-foreground">{row.count} titles</span>
                        <span className="inline-flex items-center gap-0.5 font-bold text-ring">
                          <Star className="h-3 w-3 fill-ring" />
                          {(row.avgRating || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted/70">
                      <div
                        className="h-full rounded-full bg-ring"
                        style={{ width: `${Math.max(((row.avgRating || 0) / maxGenreValue) * 100, 10)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <RankedBarList
                rows={sortedGenres.slice(0, 15)}
                maxValue={maxGenreValue}
                showAvgRating
                accentClass="bg-ring"
              />
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Globe className="h-5 w-5 text-ring" />
              Countries
            </CardTitle>
            <CardDescription>{stats.uniqueCountries} production origins</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[380px] overflow-y-auto">
            <RankedBarList
              rows={stats.countryBreakdown.slice(0, 15)}
              maxValue={maxCountryCount}
              accentClass="bg-blue-500"
            />
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                {originTab === "networks" ? (
                  <Tv className="h-5 w-5 text-ring" />
                ) : (
                  <Languages className="h-5 w-5 text-ring" />
                )}
                {originTab === "networks" ? "Networks" : "Languages"}
              </CardTitle>
              <CardDescription>
                {originTab === "networks"
                  ? `${stats.uniqueNetworks} broadcasters & streamers`
                  : `${stats.uniqueLanguages} spoken languages`}
              </CardDescription>
            </div>
            <SegmentedToggle
              value={originTab}
              onChange={setOriginTab}
              options={[
                { value: "networks", label: "Networks" },
                { value: "languages", label: "Languages" },
              ]}
            />
          </CardHeader>
          <CardContent className="max-h-[380px] overflow-y-auto">
            <RankedBarList
              rows={activeOriginRows.slice(0, 15)}
              maxValue={maxOriginCount}
              accentClass={originTab === "networks" ? "bg-emerald-500" : "bg-amber-500"}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* Cast & Creators / Directors */}
      <motion.div {...fadeUp} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-ring" />
              Cast You Watch Most
            </CardTitle>
            <CardDescription>Live-action cast (anime excluded) — click any actor to jump to their shows</CardDescription>
          </CardHeader>
          <CardContent>
            <PersonGrid people={stats.topCast} roleLabel="Cast" />
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clapperboard className="h-5 w-5 text-ring" />
                Behind the Camera
              </CardTitle>
              <CardDescription>
                {crewTab === "creators"
                  ? "Showrunners & series creators across your vault"
                  : "Most frequent episode directors across your vault"}
              </CardDescription>
            </div>
            <SegmentedToggle
              value={crewTab}
              onChange={setCrewTab}
              options={[
                { value: "creators", label: "Creators" },
                { value: "directors", label: "Directors" },
              ]}
            />
          </CardHeader>
          <CardContent>
            <PersonGrid
              people={crewTab === "creators" ? stats.topCreators : stats.topDirectors}
              roleLabel={crewTab === "creators" ? "Creators" : "Directors"}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* Taste Fingerprint + Rating vs TMDB */}
      <motion.div {...fadeUp} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-ring" />
              Your Taste Fingerprint
            </CardTitle>
            <CardDescription>
              Top recurring themes across {stats.uniqueKeywords} unique TMDB keywords
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {stats.topKeywords.map((kw) => {
                const ratio = kw.count / maxKeywordCount;
                const tierClass =
                  ratio >= 0.7
                    ? "border-ring/50 bg-ring/15 text-ring text-sm font-bold"
                    : ratio >= 0.45
                    ? "border-border bg-secondary/70 text-foreground text-[13px] font-semibold"
                    : "border-border/60 bg-background/40 text-muted-foreground text-xs font-medium";
                return (
                  <span
                    key={kw.keyword}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 capitalize transition-colors hover:border-ring/60",
                      tierClass
                    )}
                  >
                    {kw.keyword}
                    <span className="text-[11px] opacity-70 tabular-nums">×{kw.count}</span>
                  </span>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Scale className="h-5 w-5 text-ring" />
                Your Taste vs TMDB
              </CardTitle>
              <CardDescription>
                {stats.avgTmdbRating !== null && stats.ratingDelta !== null
                  ? `You average ${stats.avgRating.toFixed(2)} vs TMDB's ${stats.avgTmdbRating.toFixed(2)} (${
                      stats.ratingDelta >= 0 ? "+" : ""
                    }${stats.ratingDelta.toFixed(2)})`
                  : "Comparing your scores against community ratings"}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-500">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Higher Than TMDB
              </p>
              <div className="space-y-2">
                {stats.higherThanTmdb.map((item) => (
                  <Link
                    key={item.id}
                    href={`/media/${item.id}`}
                    onClick={saveStatsReferrer}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs transition-colors hover:border-emerald-500/40 hover:bg-accent/40"
                  >
                    <span className="truncate font-semibold text-foreground">{item.title}</span>
                    <span className="shrink-0 font-bold text-emerald-500 tabular-nums">
                      {item.userRating.toFixed(1)}{" "}
                      <span className="font-normal text-muted-foreground">
                        vs {item.tmdbRating.toFixed(1)}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-400">
                <ArrowDownRight className="h-3.5 w-3.5" />
                Lower Than TMDB
              </p>
              <div className="space-y-2">
                {stats.lowerThanTmdb.map((item) => (
                  <Link
                    key={item.id}
                    href={`/media/${item.id}`}
                    onClick={saveStatsReferrer}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/45 px-3 py-2 text-xs transition-colors hover:border-rose-400/40 hover:bg-accent/40"
                  >
                    <span className="truncate font-semibold text-foreground">{item.title}</span>
                    <span className="shrink-0 font-bold text-rose-400 tabular-nums">
                      {item.userRating.toFixed(1)}{" "}
                      <span className="font-normal text-muted-foreground">
                        vs {item.tmdbRating.toFixed(1)}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Vault Records & Milestones */}
      <motion.section {...fadeUp} className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black tracking-tight">Vault Records</h2>
            <p className="text-sm text-muted-foreground">Extreme milestones across your collection</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {milestones.map((m) => (
            <Link
              key={m.label}
              href={`/media/${m.item.id}`}
              onClick={saveStatsReferrer}
              className="group flex items-center gap-4 rounded-xl border border-border/60 bg-card/60 p-4 shadow-sm backdrop-blur-sm transition-all hover:border-ring/50 hover:bg-card"
            >
              <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-muted shadow-md">
                {m.item.poster && (
                  <img
                    src={m.item.poster}
                    alt={m.item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ring">
                  {m.icon}
                  {m.label}
                </div>
                <p className="truncate text-base font-bold text-foreground group-hover:text-ring transition-colors">
                  {m.item.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{m.metric}</p>
              </div>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* Top 10 Rated Gallery */}
      <motion.section {...fadeUp}>
        <Card className="border-border/60 bg-card/60 shadow-md backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Trophy className="h-5 w-5 text-ring" />
              Your Top Rated
            </CardTitle>
            <CardDescription>The highest scores in your entire vault</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
              {stats.topRated.map((item, idx) => (
                <Link
                  key={item.id}
                  href={`/media/${item.id}`}
                  onClick={saveStatsReferrer}
                  className="group block"
                >
                  <div className="relative mb-2 aspect-[2/3] overflow-hidden rounded-xl border border-border/50 bg-muted shadow-md">
                    <img
                      src={item.poster}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-md bg-black/75 text-xs font-black text-white backdrop-blur-sm tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-ring backdrop-blur-sm">
                      <Star className="h-3 w-3 fill-ring" />
                      <span className="text-xs font-bold tabular-nums">{item.rating.toFixed(1)}</span>
                    </div>
                  </div>
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-ring">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {item.year} · {item.episodes ? `${item.episodes} ep` : item.type}
                  </p>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
}
