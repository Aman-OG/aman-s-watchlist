import { useEffect, useMemo } from "react";
import { useRoute, useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  Clapperboard,
  Clock,
  Film,
  Globe,
  Heart,
  Hourglass,
  Languages,
  Layers,
  Sparkles,
  Star,
  Tag,
  Tv,
  Users,
} from "lucide-react";
import { useMediaById, useWatchlist } from "@/hooks/useWatchlist";
import { useMediaDetailsById } from "@/hooks/useWatchlistDetails";
import { MediaCard } from "@/components/MediaCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function formatBingeTime(minutes?: number): string | null {
  if (!minutes || minutes <= 0) return null;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
  }
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function formatStatus(status?: string): string {
  if (!status) return "";
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function MediaDetail() {
  const [, params] = useRoute("/media/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id, 10) : 0;

  const baseMedia = useMediaById(id);
  const watchlist = useWatchlist();
  const { details, detailsMap, isLoading: detailsLoading } = useMediaDetailsById(id);

  // Scroll to top when navigating between detail pages (e.g. via "More Like This")
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const media = useMemo(() => {
    if (!baseMedia) return null;
    return { ...baseMedia, ...(details || {}) };
  }, [baseMedia, details]);

  // Smart similarity matching by shared genres (weight 3) + TMDB keywords (weight 2) + same type
  const similarItems = useMemo(() => {
    if (!media) return [];
    const targetGenres = new Set(media.genres.map((g) => g.toLowerCase()));
    const targetKeywords = new Set((media.keywords || []).map((k) => k.toLowerCase()));

    return watchlist
      .filter((candidate) => candidate.id !== media.id)
      .map((candidate) => {
        let score = 0;
        for (const g of candidate.genres) {
          if (targetGenres.has(g.toLowerCase())) score += 3;
        }
        const candKeywords = detailsMap?.[String(candidate.id)]?.keywords || [];
        for (const kw of candKeywords) {
          if (targetKeywords.has(kw.toLowerCase())) score += 2;
        }
        if (candidate.type === media.type) score += 1;
        return { item: candidate, score };
      })
      .filter((entry) => entry.score >= 3)
      .sort((a, b) => b.score - a.score || (b.item.rating || 0) - (a.item.rating || 0))
      .slice(0, 5)
      .map((entry) => entry.item);
  }, [media, watchlist, detailsMap]);

  const handleBack = () => {
    const referrer = sessionStorage.getItem("mediaDetailReferrer");
    if (referrer && referrer !== "/") {
      setLocation(referrer);
      setTimeout(() => {
        const scrollPos = sessionStorage.getItem(`scrollPos_${referrer}`);
        if (scrollPos) {
          window.scrollTo(0, parseInt(scrollPos, 10));
        }
      }, 50);
    } else {
      setLocation("/");
    }
  };

  if (!media) {
    return (
      <div className="container mx-auto px-4 py-24 text-center">
        <h2 className="text-3xl font-bold mb-4">Media not found</h2>
        <p className="text-muted-foreground mb-6">Looking for ID: {id}</p>
        <Button onClick={handleBack}>Back</Button>
      </div>
    );
  }

  const bingeTime = formatBingeTime(media.runtime);
  const totalHours = media.runtime ? Math.round(media.runtime / 60) : null;
  const ratingDiff =
    typeof media.tmdbRating === "number" && media.tmdbRating > 0 && media.rating > 0
      ? Number((media.rating - media.tmdbRating).toFixed(1))
      : null;

  const hasMetadataChips =
    (media.networks?.length || 0) > 0 ||
    (media.countries?.length || 0) > 0 ||
    (media.languages?.length || 0) > 0;

  return (
    <div className="w-full pb-24">
      {/* True Widescreen Landscape Hero Banner */}
      <div className="relative h-[46vh] min-h-[340px] max-h-[520px] w-full bg-background overflow-hidden">
        <div className="absolute inset-0 z-0">
          {media.banner || media.poster ? (
            <img
              src={media.banner || media.poster}
              alt={media.title}
              className="w-full h-full object-cover object-center opacity-55"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/35 to-transparent" />
        </div>

        <div className="container mx-auto px-4 relative z-10 h-full flex items-start pt-6">
          <Button
            variant="ghost"
            className="text-white hover:bg-white/20 bg-black/35 backdrop-blur-md border border-white/10"
            onClick={handleBack}
          >
            <ChevronLeft className="w-4 h-4 mr-1.5" />
            Back
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 -mt-32 md:-mt-44 relative z-20 space-y-12">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
          {/* Poster */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="w-44 sm:w-52 md:w-64 lg:w-72 shrink-0 self-start rounded-2xl overflow-hidden shadow-2xl border border-border/70 bg-card"
          >
            {media.poster ? (
              <img
                src={media.poster}
                alt={media.title}
                className="w-full h-auto object-cover aspect-[2/3]"
              />
            ) : (
              <div className="w-full aspect-[2/3] flex flex-col items-center justify-center text-muted-foreground bg-muted">
                {media.type === "anime" ? (
                  <Tv className="w-16 h-16 mb-4 opacity-20" />
                ) : (
                  <Film className="w-16 h-16 mb-4 opacity-20" />
                )}
                <span>No Poster</span>
              </div>
            )}
          </motion.div>

          {/* Header & Primary Info */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.45 }}
            className="flex-1 pt-2 md:pt-24 space-y-6"
          >
            <div>
              <div className="flex flex-wrap gap-2 mb-3">
                <Badge
                  variant="secondary"
                  className="uppercase tracking-widest text-[11px] font-bold px-3 py-1"
                >
                  {media.type}
                </Badge>
                {media.status && (
                  <Badge
                    variant="outline"
                    className="text-[11px] font-bold px-3 py-1 border-ring/40 bg-ring/10 text-ring"
                  >
                    {formatStatus(media.status)}
                  </Badge>
                )}
                {media.originalStatus && (
                  <Badge variant="outline" className="text-[11px] px-3 py-1 border-border/70 text-muted-foreground">
                    {media.originalStatus}
                  </Badge>
                )}
                {media.favorite && (
                  <Badge variant="destructive" className="text-[11px] font-bold px-3 py-1">
                    <Heart className="w-3 h-3 mr-1 fill-current" />
                    Favorite
                  </Badge>
                )}
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black leading-tight tracking-tight">
                {media.title}
              </h1>
            </div>

            {/* Ratings comparison card */}
            <div className="flex flex-wrap items-center gap-3">
              {media.rating > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl border border-ring/35 bg-card/75 px-4 py-2.5 backdrop-blur-md shadow-sm">
                  <Star className="w-5 h-5 text-ring fill-ring" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Aman's Rating
                    </p>
                    <p className="text-xl font-black leading-none text-foreground tabular-nums">
                      {media.rating.toFixed(1)}
                      <span className="text-xs font-normal text-muted-foreground"> / 10</span>
                    </p>
                  </div>
                </div>
              )}

              {typeof media.tmdbRating === "number" && media.tmdbRating > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/65 px-4 py-2.5 backdrop-blur-md shadow-sm">
                  <Sparkles className="w-5 h-5 text-blue-400" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      TMDB Score
                    </p>
                    <p className="text-xl font-black leading-none text-foreground tabular-nums">
                      {media.tmdbRating.toFixed(1)}
                      <span className="text-xs font-normal text-muted-foreground"> / 10</span>
                    </p>
                  </div>
                </div>
              )}

              {ratingDiff !== null && (
                <div
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold tabular-nums ${
                    ratingDiff > 0
                      ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-500"
                      : ratingDiff < 0
                      ? "border-rose-400/35 bg-rose-400/12 text-rose-400"
                      : "border-border bg-muted/50 text-muted-foreground"
                  }`}
                >
                  {ratingDiff > 0 ? (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  ) : ratingDiff < 0 ? (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  ) : null}
                  {ratingDiff === 0
                    ? "Matches TMDB"
                    : `${ratingDiff > 0 ? "+" : ""}${ratingDiff.toFixed(1)} vs TMDB`}
                </div>
              )}
            </div>

            {/* Key Stats Strip */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-medium text-muted-foreground">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-ring/80" />
                <span className="tabular-nums">{media.year}</span>
              </div>
              {media.seasons ? (
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-ring/80" />
                  <span className="tabular-nums">
                    {media.seasons} {media.seasons === 1 ? "Season" : "Seasons"}
                  </span>
                </div>
              ) : null}
              {media.episodes ? (
                <div className="flex items-center gap-2">
                  <Tv className="w-4 h-4 text-ring/80" />
                  <span className="tabular-nums">
                    {media.episodes} {media.episodes === 1 ? "Episode" : "Episodes"}
                  </span>
                </div>
              ) : null}
              {media.episodeRuntime ? (
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-ring/80" />
                  <span className="tabular-nums">~{media.episodeRuntime} min / ep</span>
                </div>
              ) : null}
              {bingeTime ? (
                <div className="flex items-center gap-2 text-foreground font-semibold">
                  <Hourglass className="w-4 h-4 text-ring" />
                  <span className="tabular-nums">
                    {bingeTime} total
                    {totalHours && totalHours >= 24 ? ` (${totalHours.toLocaleString()}h)` : ""}
                  </span>
                </div>
              ) : null}
            </div>

            {/* Genres */}
            {media.genres.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {media.genres.map((genre) => (
                  <Badge
                    key={genre}
                    variant="secondary"
                    className="bg-secondary/60 text-foreground border border-border/50 px-3 py-1"
                  >
                    {genre}
                  </Badge>
                ))}
              </div>
            )}

            {/* Networks, Countries & Languages */}
            {hasMetadataChips && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {media.networks && media.networks.length > 0 && (
                  <div className="rounded-xl border border-border/60 bg-card/55 px-3.5 py-2.5">
                    <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Tv className="w-3 h-3 text-ring" />
                      Network
                    </p>
                    <p className="text-sm font-semibold text-foreground line-clamp-2">
                      {media.networks.join(", ")}
                    </p>
                  </div>
                )}
                {media.countries && media.countries.length > 0 && (
                  <div className="rounded-xl border border-border/60 bg-card/55 px-3.5 py-2.5">
                    <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Globe className="w-3 h-3 text-ring" />
                      Country
                    </p>
                    <p className="text-sm font-semibold text-foreground line-clamp-2">
                      {media.countries.join(", ")}
                    </p>
                  </div>
                )}
                {media.languages && media.languages.length > 0 && (
                  <div className="rounded-xl border border-border/60 bg-card/55 px-3.5 py-2.5">
                    <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Languages className="w-3 h-3 text-ring" />
                      Languages
                    </p>
                    <p className="text-sm font-semibold text-foreground line-clamp-2">
                      {media.languages.slice(0, 4).join(", ")}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Synopsis */}
            {media.synopsis ? (
              <div className="pt-2">
                <h2 className="text-lg font-bold mb-2.5 flex items-center gap-2">
                  Synopsis
                </h2>
                <p className="text-base md:text-lg leading-relaxed text-muted-foreground">
                  {media.synopsis}
                </p>
              </div>
            ) : detailsLoading ? (
              <div className="space-y-2 pt-2 animate-pulse">
                <div className="h-5 w-28 rounded bg-muted/60" />
                <div className="h-4 w-full rounded bg-muted/40" />
                <div className="h-4 w-5/6 rounded bg-muted/40" />
              </div>
            ) : null}

            {/* Personal Thoughts / Review */}
            {(media.review || media.thoughts) && (
              <div className="bg-card/70 border border-ring/30 rounded-2xl p-6 relative backdrop-blur-sm">
                <div className="absolute -top-3 left-5 rounded-full bg-ring px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-zinc-950">
                  Aman's Take
                </div>
                <p className="text-base md:text-lg leading-relaxed italic text-foreground pt-1">
                  "{media.review || media.thoughts}"
                </p>
              </div>
            )}
          </motion.div>
        </div>

        {/* Creators & Directors */}
        {((media.creators?.length || 0) > 0 || (media.directors?.length || 0) > 0) && (
          <section className="space-y-5">
            <h2 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
              <Clapperboard className="w-6 h-6 text-ring" />
              Creators & Direction
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {media.creators && media.creators.length > 0 && (
                <div className="rounded-2xl border border-border/60 bg-card/55 p-5 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Created By
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {media.creators.map((creator) => (
                      <div
                        key={creator.id}
                        className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/50 pr-4 pl-1.5 py-1.5"
                      >
                        <Avatar className="h-10 w-10 border border-border/80">
                          <AvatarImage
                            src={
                              creator.profile_path
                                ? `https://image.tmdb.org/t/p/w185${creator.profile_path}`
                                : undefined
                            }
                            alt={creator.name}
                            className="object-cover"
                          />
                          <AvatarFallback className="text-xs font-bold bg-muted">
                            {getInitials(creator.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-semibold text-foreground">{creator.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {media.directors && media.directors.length > 0 && (
                <div className="rounded-2xl border border-border/60 bg-card/55 p-5 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Key Directors
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {media.directors.slice(0, 5).map((director) => (
                      <div
                        key={director.id}
                        className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/50 pr-4 pl-1.5 py-1.5"
                      >
                        <Avatar className="h-10 w-10 border border-border/80">
                          <AvatarImage
                            src={
                              director.profile_path
                                ? `https://image.tmdb.org/t/p/w185${director.profile_path}`
                                : undefined
                            }
                            alt={director.name}
                            className="object-cover"
                          />
                          <AvatarFallback className="text-xs font-bold bg-muted">
                            {getInitials(director.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-semibold text-foreground">{director.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Cast Row */}
        {media.cast && media.cast.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
              <Users className="w-6 h-6 text-ring" />
              Main Cast
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-3 snap-x">
              {media.cast.map((member) => (
                <div
                  key={member.id}
                  className="snap-start shrink-0 w-32 sm:w-36 rounded-2xl border border-border/60 bg-card/60 p-3 flex flex-col items-center text-center transition-colors hover:border-ring/40"
                >
                  <div className="w-full aspect-[3/4] mb-2.5 overflow-hidden rounded-xl bg-muted border border-border/50">
                    {member.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${member.profile_path}`}
                        alt={member.name}
                        className="w-full h-full object-cover object-top"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-lg font-bold text-muted-foreground/60">
                        {getInitials(member.name)}
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-bold text-foreground line-clamp-2 leading-snug">
                    {member.name}
                  </p>
                  {member.character && (
                    <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2 leading-tight">
                      {member.character}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Theme Tags / Keywords */}
        {media.keywords && media.keywords.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Tag className="w-4 h-4 text-ring" />
              Themes & Keywords
            </h2>
            <div className="flex flex-wrap gap-2">
              {media.keywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-full border border-border/70 bg-card/60 px-3 py-1 text-xs font-medium capitalize text-muted-foreground"
                >
                  {kw}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* More Like This in the Vault */}
        {similarItems.length > 0 && (
          <section className="space-y-5 pt-4 border-t border-border/50">
            <div>
              <h2 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
                <Sparkles className="w-6 h-6 text-ring" />
                More Like This in the Vault
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Matched by overlapping genres and themes across your watchlist
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {similarItems.map((item, idx) => (
                <MediaCard key={item.id} item={item} index={idx} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
