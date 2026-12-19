import { useState, useEffect } from "react";
import { allItems } from "./useWatchlist";
import type { WatchItem } from "@/types";

const TMDB_API_KEY = "63f19171301e5289b3acd7c289e46ee3";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";

interface TMDBMovieDetails {
  runtime: number; // in minutes
  genres: { id: number; name: string }[];
  production_countries: { iso_3169_1: string; name: string }[];
  spoken_languages: { iso_639_1: string; english_name: string; name: string }[];
  keywords: { keywords: { id: number; name: string }[] };
  credits: {
    cast: { id: number; name: string; profile_path: string | null; character: string }[];
    crew: { id: number; name: string; job: string; profile_path: string | null }[];
  };
}

interface TMDBTVDetails {
  episode_run_time: number[];
  number_of_episodes: number;
  number_of_seasons: number;
  genres: { id: number; name: string }[];
  production_countries: { iso_3169_1: string; name: string }[];
  spoken_languages: { iso_639_1: string; english_name: string; name: string }[];
  keywords: { results: { id: number; name: string }[] };
  aggregate_credits: {
    cast: { id: number; name: string; profile_path: string | null; roles: { character: string }[]; total_episode_count: number }[];
    crew: { id: number; name: string; jobs: { job: string }[]; profile_path: string | null; total_episode_count: number }[];
  };
}

interface EnrichedItem extends WatchItem {
  runtime?: number; // total runtime in minutes
  cast?: { id: number; name: string; profile_path: string | null; character: string; count: number }[];
  directors?: { id: number; name: string; profile_path: string | null; count: number }[];
  countries?: string[];
  languages?: string[];
  keywords?: string[];
}

interface StatsData {
  totalItems: number;
  totalMovies: number;
  totalSeries: number;
  totalAnime: number;
  totalWatchTimeMinutes: number;
  totalWatchTimeHours: number;
  totalWatchTimeDays: number;
  avgRating: number;
  completionRate: number;
  
  // Breakdowns
  genreBreakdown: { genre: string; count: number; percentage: number }[];
  countryBreakdown: { country: string; count: number; percentage: number }[];
  languageBreakdown: { language: string; count: number; percentage: number }[];
  decadeBreakdown: { decade: string; count: number; percentage: number }[];
  yearBreakdown: { year: number; count: number }[];
  statusBreakdown: { status: string; count: number; percentage: number }[];
  typeBreakdown: { type: string; count: number; percentage: number }[];
  
  // Top Lists
  topCast: { id: number; name: string; profile_path: string | null; count: number }[];
  topDirectors: { id: number; name: string; profile_path: string | null; count: number }[];
  topKeywords: { keyword: string; count: number }[];
  topRated: WatchItem[];
  
  // Visit counter
  visitCount: number;
  
  isLoading: boolean;
  progress: number;
}

// Cache for TMDB data to avoid re-fetching
const tmdbCache = new Map<string, TMDBMovieDetails | TMDBTVDetails>();

async function fetchTMDBDetails(item: WatchItem): Promise<Partial<EnrichedItem>> {
  const cacheKey = `${item.type}-${item.id}`;
  
  if (tmdbCache.has(cacheKey)) {
    const cached = tmdbCache.get(cacheKey);
    return parseDetailedData(item, cached!);
  }

  try {
    const isTV = item.type === "series" || item.type === "anime";
    const mediaType = isTV ? "tv" : "movie";
    
    // Fetch details with append_to_response
    const detailsUrl = `${TMDB_BASE_URL}/${mediaType}/${item.id}?api_key=${TMDB_API_KEY}&append_to_response=keywords,credits${isTV ? ',aggregate_credits' : ''}`;
    const response = await fetch(detailsUrl);
    
    if (!response.ok) {
      console.warn(`Failed to fetch TMDB details for ${item.title}:`, response.status);
      return {};
    }
    
    const data = await response.json();
    tmdbCache.set(cacheKey, data);
    
    return parseDetailedData(item, data);
  } catch (error) {
    console.error(`Error fetching TMDB data for ${item.title}:`, error);
    return {};
  }
}

function parseDetailedData(item: WatchItem, data: TMDBMovieDetails | TMDBTVDetails): Partial<EnrichedItem> {
  const isTV = item.type === "series" || item.type === "anime";
  
  if (isTV) {
    const tvData = data as TMDBTVDetails;
    const avgEpisodeRuntime = tvData.episode_run_time?.[0] || 45; // default to 45 mins
    const totalRuntime = avgEpisodeRuntime * (tvData.number_of_episodes || 0);
    
    // Parse cast from aggregate_credits
    const cast = tvData.aggregate_credits?.cast?.slice(0, 20).map(c => ({
      id: c.id,
      name: c.name,
      profile_path: c.profile_path,
      character: c.roles?.[0]?.character || "",
      count: c.total_episode_count || 1
    })) || [];
    
    // Parse directors from aggregate_credits
    const directors = tvData.aggregate_credits?.crew
      ?.filter(c => c.jobs?.some(j => j.job === "Director"))
      .slice(0, 10)
      .map(d => ({
        id: d.id,
        name: d.name,
        profile_path: d.profile_path,
        count: d.total_episode_count || 1
      })) || [];
    
    return {
      runtime: totalRuntime,
      cast,
      directors,
      countries: tvData.production_countries?.map(c => c.name) || [],
      languages: tvData.spoken_languages?.map(l => l.english_name) || [],
      keywords: tvData.keywords?.results?.map(k => k.name) || []
    };
  } else {
    const movieData = data as TMDBMovieDetails;
    
    // Parse cast
    const cast = movieData.credits?.cast?.slice(0, 20).map(c => ({
      id: c.id,
      name: c.name,
      profile_path: c.profile_path,
      character: c.character,
      count: 1
    })) || [];
    
    // Parse directors
    const directors = movieData.credits?.crew
      ?.filter(c => c.job === "Director")
      .slice(0, 10)
      .map(d => ({
        id: d.id,
        name: d.name,
        profile_path: d.profile_path,
        count: 1
      })) || [];
    
    return {
      runtime: movieData.runtime || 120, // default to 120 mins
      cast,
      directors,
      countries: movieData.production_countries?.map(c => c.name) || [],
      languages: movieData.spoken_languages?.map(l => l.english_name) || [],
      keywords: movieData.keywords?.keywords?.map(k => k.name) || []
    };
  }
}

function calculateStats(enrichedItems: EnrichedItem[]): Omit<StatsData, 'isLoading' | 'progress' | 'visitCount'> {
  const totalItems = enrichedItems.length;
  const totalMovies = enrichedItems.filter(i => i.type === "movie").length;
  const totalSeries = enrichedItems.filter(i => i.type === "series").length;
  const totalAnime = enrichedItems.filter(i => i.type === "anime").length;
  
  // Total watch time
  const totalWatchTimeMinutes = enrichedItems.reduce((sum, item) => sum + (item.runtime || 0), 0);
  const totalWatchTimeHours = totalWatchTimeMinutes / 60;
  const totalWatchTimeDays = totalWatchTimeHours / 24;
  
  // Average rating
  const ratedItems = enrichedItems.filter(i => i.rating != null);
  const avgRating = ratedItems.length > 0
    ? ratedItems.reduce((sum, i) => sum + i.rating!, 0) / ratedItems.length
    : 0;
  
  // Completion rate
  const completed = enrichedItems.filter(i => i.status === "completed").length;
  const completionRate = totalItems > 0 ? (completed / totalItems) * 100 : 0;
  
  // Genre breakdown
  const genreMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    item.genres.forEach(genre => {
      genreMap.set(genre, (genreMap.get(genre) || 0) + 1);
    });
  });
  const genreBreakdown = Array.from(genreMap.entries())
    .map(([genre, count]) => ({
      genre,
      count,
      percentage: (count / totalItems) * 100
    }))
    .sort((a, b) => b.count - a.count);
  
  // Country breakdown
  const countryMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    item.countries?.forEach(country => {
      countryMap.set(country, (countryMap.get(country) || 0) + 1);
    });
  });
  const countryBreakdown = Array.from(countryMap.entries())
    .map(([country, count]) => ({
      country,
      count,
      percentage: (count / totalItems) * 100
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);
  
  // Language breakdown
  const languageMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    item.languages?.forEach(language => {
      languageMap.set(language, (languageMap.get(language) || 0) + 1);
    });
  });
  const languageBreakdown = Array.from(languageMap.entries())
    .map(([language, count]) => ({
      language,
      count,
      percentage: (count / totalItems) * 100
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);
  
  // Decade breakdown
  const decadeMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    const decade = `${Math.floor(item.year / 10) * 10}s`;
    decadeMap.set(decade, (decadeMap.get(decade) || 0) + 1);
  });
  const decadeBreakdown = Array.from(decadeMap.entries())
    .map(([decade, count]) => ({
      decade,
      count,
      percentage: (count / totalItems) * 100
    }))
    .sort((a, b) => a.decade.localeCompare(b.decade));
  
  // Year breakdown
  const yearMap = new Map<number, number>();
  enrichedItems.forEach(item => {
    yearMap.set(item.year, (yearMap.get(item.year) || 0) + 1);
  });
  const yearBreakdown = Array.from(yearMap.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);
  
  // Status breakdown
  const statusMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    const status = item.status || "unknown";
    statusMap.set(status, (statusMap.get(status) || 0) + 1);
  });
  const statusBreakdown = Array.from(statusMap.entries())
    .map(([status, count]) => ({
      status,
      count,
      percentage: (count / totalItems) * 100
    }))
    .sort((a, b) => b.count - a.count);
  
  // Type breakdown
  const typeMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    typeMap.set(item.type, (typeMap.get(item.type) || 0) + 1);
  });
  const typeBreakdown = Array.from(typeMap.entries())
    .map(([type, count]) => ({
      type,
      count,
      percentage: (count / totalItems) * 100
    }))
    .sort((a, b) => b.count - a.count);
  
  // Top cast
  const castMap = new Map<number, { name: string; profile_path: string | null; count: number }>();
  enrichedItems.forEach(item => {
    item.cast?.forEach(c => {
      const existing = castMap.get(c.id);
      if (existing) {
        existing.count += 1;
      } else {
        castMap.set(c.id, { name: c.name, profile_path: c.profile_path, count: 1 });
      }
    });
  });
  const topCast = Array.from(castMap.entries())
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
  
  // Top directors
  const directorMap = new Map<number, { name: string; profile_path: string | null; count: number }>();
  enrichedItems.forEach(item => {
    item.directors?.forEach(d => {
      const existing = directorMap.get(d.id);
      if (existing) {
        existing.count += 1;
      } else {
        directorMap.set(d.id, { name: d.name, profile_path: d.profile_path, count: 1 });
      }
    });
  });
  const topDirectors = Array.from(directorMap.entries())
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
  
  // Top keywords
  const keywordMap = new Map<string, number>();
  enrichedItems.forEach(item => {
    item.keywords?.forEach(keyword => {
      keywordMap.set(keyword, (keywordMap.get(keyword) || 0) + 1);
    });
  });
  const topKeywords = Array.from(keywordMap.entries())
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
  
  // Top rated
  const topRated = [...enrichedItems]
    .filter(i => i.rating != null)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 10);
  
  return {
    totalItems,
    totalMovies,
    totalSeries,
    totalAnime,
    totalWatchTimeMinutes,
    totalWatchTimeHours,
    totalWatchTimeDays,
    avgRating,
    completionRate,
    genreBreakdown,
    countryBreakdown,
    languageBreakdown,
    decadeBreakdown,
    yearBreakdown,
    statusBreakdown,
    typeBreakdown,
    topCast,
    topDirectors,
    topKeywords,
    topRated
  };
}

export function useStats() {
  const [stats, setStats] = useState<StatsData>({
    totalItems: 0,
    totalMovies: 0,
    totalSeries: 0,
    totalAnime: 0,
    totalWatchTimeMinutes: 0,
    totalWatchTimeHours: 0,
    totalWatchTimeDays: 0,
    avgRating: 0,
    completionRate: 0,
    genreBreakdown: [],
    countryBreakdown: [],
    languageBreakdown: [],
    decadeBreakdown: [],
    yearBreakdown: [],
    statusBreakdown: [],
    typeBreakdown: [],
    topCast: [],
    topDirectors: [],
    topKeywords: [],
    topRated: [],
    visitCount: 0,
    isLoading: true,
    progress: 0
  });

  useEffect(() => {
    const enrichAndCalculate = async () => {
      setStats(prev => ({ ...prev, isLoading: true, progress: 0 }));
      
      // Increment visit counter
      const visitKey = "watchvault_visit_count";
      const currentVisits = parseInt(localStorage.getItem(visitKey) || "0", 10);
      const newVisitCount = currentVisits + 1;
      localStorage.setItem(visitKey, newVisitCount.toString());
      
      const enrichedItems: EnrichedItem[] = [];
      const totalCount = allItems.length;
      
      // Fetch TMDB data for all items in batches to avoid rate limiting
      const batchSize = 5;
      for (let i = 0; i < allItems.length; i += batchSize) {
        const batch = allItems.slice(i, i + batchSize);
        const enrichedBatch = await Promise.all(
          batch.map(async (item) => {
            const enrichment = await fetchTMDBDetails(item);
            return { ...item, ...enrichment };
          })
        );
        
        enrichedItems.push(...enrichedBatch);
        
        const progress = Math.round(((i + batch.length) / totalCount) * 100);
        setStats(prev => ({ ...prev, progress }));
        
        // Small delay to respect rate limits
        if (i + batchSize < allItems.length) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }
      
      // Calculate all stats
      const calculatedStats = calculateStats(enrichedItems);
      
      setStats({
        ...calculatedStats,
        visitCount: newVisitCount,
        isLoading: false,
        progress: 100
      });
    };

    enrichAndCalculate();
  }, []);

  return stats;
}
