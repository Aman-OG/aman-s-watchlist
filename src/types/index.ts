export interface PersonCredit {
  id: number;
  name: string;
  profile_path: string | null;
}

export interface CastCredit extends PersonCredit {
  character: string;
  episodeCount?: number;
}

/** Heavy per-title metadata stored in data/watchlist-details.json and lazy-loaded on demand. */
export interface MediaDetails {
  synopsis?: string;
  voteCount?: number;
  originalStatus?: string;
  runtimeSource?: string;
  languages?: string[];
  creators?: PersonCredit[];
  directors?: PersonCredit[];
  cast?: CastCredit[];
  keywords?: string[];
}

/** Core + lightweight browse/filter metadata stored in data/watchlist.json. */
export interface MediaItem extends MediaDetails {
  id: number;
  title: string;
  type: "anime" | "series" | "movie";
  year: number;
  genres: string[];
  poster: string;
  banner?: string;
  status: "completed" | "watching" | "plan_to_watch" | "dropped" | "ongoing" | "cancelled" | "Not completed" | string;
  rating: number;
  favorite: boolean;
  thoughts?: string;
  review?: string;
  episodes?: number;
  seasons?: number;
  // Lightweight TMDB metadata kept in watchlist.json for instant filtering/sorting
  tmdbId?: number;
  extraTmdbIds?: number[];
  tmdbRating?: number;
  episodeRuntime?: number;
  runtime?: number; // total runtime in minutes
  countries?: string[];
  networks?: string[];
}

export type WatchlistDetailsMap = Record<string, MediaDetails>;

export interface Stats {
  totalItems: number;
  totalAnime: number;
  totalSeries: number;
  averageRating: number;
  highestRated: MediaItem | null;
  totalCompleted: number;
  totalWatching: number;
  totalPlanToWatch: number;
  favoriteCount: number;
  ratingDistribution: { range: string; count: number }[];
  genreBreakdown: { genre: string; count: number }[];
}
