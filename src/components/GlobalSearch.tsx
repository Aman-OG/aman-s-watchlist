import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft,
  BarChart3,
  Clapperboard,
  Film,
  Heart,
  Home,
  Search,
  Star,
  Tv,
  User,
} from "lucide-react";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useWatchlistDetails } from "@/hooks/useWatchlistDetails";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MediaItem } from "@/types";

interface PersonIndexEntry {
  id: number;
  name: string;
  profile_path: string | null;
  role: "actor" | "creator";
  shows: MediaItem[];
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedPerson, setSelectedPerson] = useState<PersonIndexEntry | null>(null);
  const [location, setLocation] = useLocation();
  const watchlist = useWatchlist();
  const { detailsMap, isLoading } = useWatchlistDetails(open);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Reset state whenever modal closes
  useEffect(() => {
    if (!open) {
      setQuery("");
      setSelectedPerson(null);
    }
  }, [open]);

  // Build people index once lazy details are loaded
  const peopleIndex = useMemo(() => {
    if (!detailsMap) return { actors: [] as PersonIndexEntry[], creators: [] as PersonIndexEntry[] };
    const actorMap = new Map<number, PersonIndexEntry>();
    const creatorMap = new Map<number, PersonIndexEntry>();

    for (const item of watchlist) {
      const det = detailsMap[String(item.id)];
      if (!det) continue;

      for (const c of det.creators || []) {
        if (!c?.id) continue;
        const entry = creatorMap.get(c.id) || {
          id: c.id,
          name: c.name,
          profile_path: c.profile_path || null,
          role: "creator" as const,
          shows: [],
        };
        if (!entry.shows.some((s) => s.id === item.id)) entry.shows.push(item);
        if (!entry.profile_path && c.profile_path) entry.profile_path = c.profile_path;
        creatorMap.set(c.id, entry);
      }

      if (item.type !== "anime") {
        for (const a of det.cast || []) {
          if (!a?.id) continue;
          const entry = actorMap.get(a.id) || {
            id: a.id,
            name: a.name,
            profile_path: a.profile_path || null,
            role: "actor" as const,
            shows: [],
          };
          if (!entry.shows.some((s) => s.id === item.id)) entry.shows.push(item);
          if (!entry.profile_path && a.profile_path) entry.profile_path = a.profile_path;
          actorMap.set(a.id, entry);
        }
      }
    }

    const sorter = (a: PersonIndexEntry, b: PersonIndexEntry) =>
      b.shows.length - a.shows.length || a.name.localeCompare(b.name);

    return {
      actors: Array.from(actorMap.values()).sort(sorter),
      creators: Array.from(creatorMap.values()).sort(sorter),
    };
  }, [watchlist, detailsMap]);

  const trimmed = query.trim().toLowerCase();

  const matchingShows = useMemo(() => {
    if (!trimmed) {
      return [...watchlist].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 5);
    }
    return watchlist
      .filter(
        (item) =>
          item.title.toLowerCase().includes(trimmed) ||
          item.genres.some((g) => g.toLowerCase().includes(trimmed)) ||
          String(item.year).includes(trimmed) ||
          (item.networks || []).some((n) => n.toLowerCase().includes(trimmed))
      )
      .sort((a, b) => {
        const aStarts = a.title.toLowerCase().startsWith(trimmed) ? 1 : 0;
        const bStarts = b.title.toLowerCase().startsWith(trimmed) ? 1 : 0;
        return bStarts - aStarts || (b.rating || 0) - (a.rating || 0);
      })
      .slice(0, 8);
  }, [watchlist, trimmed]);

  const matchingActors = useMemo(() => {
    if (!trimmed) return [];
    return peopleIndex.actors.filter((p) => p.name.toLowerCase().includes(trimmed)).slice(0, 6);
  }, [peopleIndex.actors, trimmed]);

  const matchingCreators = useMemo(() => {
    if (!trimmed) return [];
    return peopleIndex.creators.filter((p) => p.name.toLowerCase().includes(trimmed)).slice(0, 6);
  }, [peopleIndex.creators, trimmed]);

  const navigateTo = (href: string, trackReferrer = false) => {
    if (trackReferrer) {
      try {
        sessionStorage.setItem("mediaDetailReferrer", location);
        sessionStorage.setItem(`scrollPos_${location}`, String(window.scrollY));
      } catch {
        // ignore
      }
    }
    setOpen(false);
    setLocation(href);
    window.scrollTo(0, 0);
  };

  const handleSelectPerson = (person: PersonIndexEntry) => {
    if (person.shows.length === 1) {
      navigateTo(`/media/${person.shows[0].id}`, true);
    } else {
      setSelectedPerson(person);
    }
  };

  return (
    <>
      {/* Desktop trigger pill */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden sm:inline-flex items-center gap-2.5 h-9 px-3 rounded-lg border border-border/70 bg-card/60 text-xs font-medium text-muted-foreground transition-colors hover:border-ring/50 hover:text-foreground"
        aria-label="Search vault"
      >
        <Search className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">Search shows, cast, creators...</span>
        <span className="lg:hidden">Search...</span>
      </button>

      {/* Mobile trigger icon */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="sm:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        aria-label="Search vault"
      >
        <Search className="w-5 h-5" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden border-border/80 bg-popover shadow-2xl">
          <DialogTitle className="sr-only">Quick Search</DialogTitle>
          <DialogDescription className="sr-only">
            Search across shows, anime, actors, and creators in Aman's Watchlist.
          </DialogDescription>

          {selectedPerson ? (
            <div className="flex flex-col">
              <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSelectedPerson(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label="Back to search results"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <Avatar className="h-9 w-9 border border-border">
                  <AvatarImage
                    src={
                      selectedPerson.profile_path
                        ? `https://image.tmdb.org/t/p/w185${selectedPerson.profile_path}`
                        : undefined
                    }
                    alt={selectedPerson.name}
                    className="object-cover"
                  />
                  <AvatarFallback className="text-xs font-bold">
                    {getInitials(selectedPerson.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {selectedPerson.name}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {selectedPerson.role} · {selectedPerson.shows.length} titles in vault
                  </p>
                </div>
              </div>

              <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
                {selectedPerson.shows
                  .sort((a, b) => (b.rating || 0) - (a.rating || 0))
                  .map((show) => (
                    <button
                      key={show.id}
                      type="button"
                      onClick={() => navigateTo(`/media/${show.id}`, true)}
                      className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
                    >
                      <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-muted">
                        {show.poster && (
                          <img src={show.poster} alt={show.title} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">{show.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {show.year} · {show.genres.slice(0, 2).join(", ")}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-ring tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-ring" />
                        {show.rating.toFixed(1)}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <Command shouldFilter={false} className="bg-transparent">
              <CommandInput
                placeholder="Search shows, actors, creators, genres..."
                value={query}
                onValueChange={setQuery}
              />
              <CommandList className="max-h-[400px] p-1">
                <CommandEmpty className="py-8 text-center text-sm text-muted-foreground">
                  {isLoading && trimmed
                    ? "Loading cast & creators index..."
                    : "No shows, actors, or creators matched."}
                </CommandEmpty>

                {matchingShows.length > 0 && (
                  <CommandGroup heading={trimmed ? "Shows & Anime" : "Top Rated in Vault"}>
                    {matchingShows.map((item) => (
                      <CommandItem
                        key={`show-${item.id}`}
                        value={`show-${item.id}`}
                        onSelect={() => navigateTo(`/media/${item.id}`, true)}
                        className="flex items-center gap-3 py-2 cursor-pointer"
                      >
                        <div className="h-11 w-8 shrink-0 overflow-hidden rounded bg-muted border border-border/50">
                          {item.poster && (
                            <img src={item.poster} alt="" className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{item.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.type.toUpperCase()} · {item.year}
                            {item.networks?.[0] ? ` · ${item.networks[0]}` : ""}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-ring tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-ring" />
                          {item.rating.toFixed(1)}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                {matchingCreators.length > 0 && (
                  <>
                    <CommandSeparator />
                    <CommandGroup heading="Creators & Showrunners">
                      {matchingCreators.map((person) => (
                        <CommandItem
                          key={`creator-${person.id}`}
                          value={`creator-${person.id}`}
                          onSelect={() => handleSelectPerson(person)}
                          className="flex items-center gap-3 py-2 cursor-pointer"
                        >
                          <Avatar className="h-8 w-8 border border-border/70">
                            <AvatarImage
                              src={
                                person.profile_path
                                  ? `https://image.tmdb.org/t/p/w185${person.profile_path}`
                                  : undefined
                              }
                              alt=""
                              className="object-cover"
                            />
                            <AvatarFallback className="text-[10px] font-bold">
                              {getInitials(person.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{person.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {person.shows.map((s) => s.title).join(", ")}
                            </p>
                          </div>
                          <Clapperboard className="w-3.5 h-3.5 text-ring shrink-0" />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </>
                )}

                {matchingActors.length > 0 && (
                  <>
                    <CommandSeparator />
                    <CommandGroup heading="Cast">
                      {matchingActors.map((person) => (
                        <CommandItem
                          key={`actor-${person.id}`}
                          value={`actor-${person.id}`}
                          onSelect={() => handleSelectPerson(person)}
                          className="flex items-center gap-3 py-2 cursor-pointer"
                        >
                          <Avatar className="h-8 w-8 border border-border/70">
                            <AvatarImage
                              src={
                                person.profile_path
                                  ? `https://image.tmdb.org/t/p/w185${person.profile_path}`
                                  : undefined
                              }
                              alt=""
                              className="object-cover"
                            />
                            <AvatarFallback className="text-[10px] font-bold">
                              {getInitials(person.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{person.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {person.shows.map((s) => s.title).join(", ")}
                            </p>
                          </div>
                          <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </>
                )}

                {!trimmed && (
                  <>
                    <CommandSeparator />
                    <CommandGroup heading="Jump To">
                      <CommandItem onSelect={() => navigateTo("/")} className="cursor-pointer">
                        <Home className="mr-2 h-4 w-4 text-ring" />
                        <span>Home</span>
                      </CommandItem>
                      <CommandItem onSelect={() => navigateTo("/series")} className="cursor-pointer">
                        <Film className="mr-2 h-4 w-4 text-ring" />
                        <span>Series Collection</span>
                      </CommandItem>
                      <CommandItem onSelect={() => navigateTo("/anime")} className="cursor-pointer">
                        <Tv className="mr-2 h-4 w-4 text-ring" />
                        <span>Anime Collection</span>
                      </CommandItem>
                      <CommandItem onSelect={() => navigateTo("/favorites")} className="cursor-pointer">
                        <Heart className="mr-2 h-4 w-4 text-ring" />
                        <span>Favorites</span>
                      </CommandItem>
                      <CommandItem onSelect={() => navigateTo("/stats")} className="cursor-pointer">
                        <BarChart3 className="mr-2 h-4 w-4 text-ring" />
                        <span>Vault Analytics</span>
                      </CommandItem>
                    </CommandGroup>
                  </>
                )}
              </CommandList>
            </Command>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
