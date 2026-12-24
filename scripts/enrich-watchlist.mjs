import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WATCHLIST_PATH = path.resolve(__dirname, "../data/watchlist.json");
const DETAILS_PATH = path.resolve(__dirname, "../data/watchlist-details.json");
const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280";
const API_KEY = process.env.TMDB_API_KEY;

if (!API_KEY) {
  console.error("Missing TMDB_API_KEY environment variable.");
  console.error('Example: $env:TMDB_API_KEY="your_key"; node scripts/enrich-watchlist.mjs');
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
const ONLY_MISSING = args.has("--only-missing");
const REFRESH_BACKDROPS = args.has("--refresh-backdrops");
const DRY_RUN = args.has("--dry-run");

const SEARCH_OVERRIDES = {
  "Vis a Vis(Locked Up)": "Vis a Vis",
  "A Knight of the Seven Kingdoms": "A Knight of the Seven Kingdoms",
  "Dutton Ranch": "The Dutton Ranch",
  "Mind Your Language": "Mind Your Language",
  "Frieren: Beyond Journey's End": "Frieren: Beyond Journey's End",
  "Code Geass: Lelouch of the Rebellion": "Code Geass",
  "Demon Slayer: Kimetsu no Yaiba": "Demon Slayer: Kimetsu no Yaiba",
  "Fullmetal Alchemist: Brotherhood": "Fullmetal Alchemist: Brotherhood",
  "The Queen's Gambit": "The Queen's Gambit",
  "The Punisher": "Marvel's The Punisher",
};

const COUNTRY_NAME_FIXES = {
  "United States of America": "United States",
  "Russian Federation": "Russia",
  "Korea, Republic of": "South Korea",
};

const GENRE_TYPO_FIXES = {
  "Physcological Drama": "Psychological Drama",
};

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

function normalizeTitle(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeCountry(name) {
  if (!name) return "";
  return COUNTRY_NAME_FIXES[name] || name;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function tmdbFetch(endpoint, params = {}, attempt = 0) {
  const url = new URL(`${TMDB_BASE}${endpoint}`);
  url.searchParams.set("api_key", API_KEY);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      url.searchParams.set(k, String(v));
    }
  }

  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    if (attempt < 4) {
      await sleep(800 * (attempt + 1));
      return tmdbFetch(endpoint, params, attempt + 1);
    }
    const causeMsg = err?.cause?.code || err?.cause?.message || "";
    throw new Error(`${err.message}${causeMsg ? ` (${causeMsg})` : ""}`);
  }
  if (res.status === 429 && attempt < 4) {
    const retryAfter = Number(res.headers.get("retry-after") || "2");
    await sleep(Math.max(retryAfter * 1000, 1500));
    return tmdbFetch(endpoint, params, attempt + 1);
  }
  if (!res.ok) {
    throw new Error(`TMDB ${endpoint} returned HTTP ${res.status}`);
  }
  return res.json();
}

function scoreCandidate(item, candidate) {
  const targetNorm = normalizeTitle(SEARCH_OVERRIDES[item.title] || item.title);
  const nameNorm = normalizeTitle(candidate.name);
  const origNorm = normalizeTitle(candidate.original_name);

  let score = 0;

  if (nameNorm === targetNorm || origNorm === targetNorm) {
    score += 120;
  } else if (
    nameNorm.startsWith(targetNorm) ||
    origNorm.startsWith(targetNorm) ||
    targetNorm.startsWith(nameNorm)
  ) {
    score += 65;
  } else if (nameNorm.includes(targetNorm) || targetNorm.includes(nameNorm)) {
    score += 40;
  }

  const airYear = candidate.first_air_date ? Number(candidate.first_air_date.slice(0, 4)) : null;
  if (airYear) {
    const diff = Math.abs(airYear - item.year);
    if (diff === 0) score += 60;
    else if (diff === 1) score += 35;
    else if (diff === 2) score += 15;
    else if (diff <= 5) score -= 5;
    else score -= 35;
  }

  const isAnimation = Array.isArray(candidate.genre_ids) && candidate.genre_ids.includes(16);
  if (item.type === "anime") {
    if (candidate.original_language === "ja") score += 25;
    if (isAnimation) score += 20;
  } else if (isAnimation && !item.genres.includes("Animation")) {
    score -= 10;
  }

  // Tie-breaker favoring well-known entries
  score += Math.min((candidate.vote_count || 0) / 500, 15);
  score += Math.min((candidate.popularity || 0) / 50, 10);

  return score;
}

async function findTmdbMatch(item) {
  const query = SEARCH_OVERRIDES[item.title] || item.title.replace(/\([^)]*\)/g, "").trim();

  const candidatesMap = new Map();

  // Search with year first
  const withYear = await tmdbFetch("/search/tv", {
    query,
    first_air_date_year: item.year,
    include_adult: false,
  });
  for (const r of withYear.results || []) candidatesMap.set(r.id, r);

  // Always broaden without year if few results or exact match missing
  if (candidatesMap.size < 3) {
    const broad = await tmdbFetch("/search/tv", { query, include_adult: false });
    for (const r of broad.results || []) candidatesMap.set(r.id, r);
  }

  const candidates = Array.from(candidatesMap.values());
  if (candidates.length === 0) {
    return { candidate: null, score: 0 };
  }

  candidates.sort((a, b) => scoreCandidate(item, b) - scoreCandidate(item, a));
  const best = candidates[0];
  return { candidate: best, score: scoreCandidate(item, best) };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function computeEpisodeRuntime(item, details) {
  const runtimes = (details.episode_run_time || []).filter((n) => typeof n === "number" && n > 0 && n < 240);
  if (runtimes.length > 0) {
    return {
      minutes: Math.round(runtimes.reduce((a, b) => a + b, 0) / runtimes.length),
      source: "episode_run_time",
    };
  }

  const s1Episodes = details["season/1"]?.episodes || [];
  const s1Runtimes = s1Episodes
    .map((ep) => ep.runtime)
    .filter((n) => typeof n === "number" && n > 0 && n < 240);
  if (s1Runtimes.length > 0) {
    const med = median(s1Runtimes);
    if (med) return { minutes: med, source: "season_1" };
  }

  const lastRuntime = details.last_episode_to_air?.runtime;
  if (typeof lastRuntime === "number" && lastRuntime > 0 && lastRuntime < 240) {
    return { minutes: lastRuntime, source: "last_episode" };
  }

  const nextRuntime = details.next_episode_to_air?.runtime;
  if (typeof nextRuntime === "number" && nextRuntime > 0 && nextRuntime < 240) {
    return { minutes: nextRuntime, source: "next_episode" };
  }

  return { minutes: item.type === "anime" ? 24 : 45, source: "fallback" };
}

function extractCountries(details) {
  const prod = (details.production_countries || [])
    .map((c) => normalizeCountry(c.name))
    .filter(Boolean);
  if (prod.length > 0) return [...new Set(prod)];

  const origins = (details.origin_country || [])
    .map((code) => {
      try {
        return normalizeCountry(regionNames.of(code) || code);
      } catch {
        return code;
      }
    })
    .filter(Boolean);
  return [...new Set(origins)];
}

function extractLanguages(details) {
  const spoken = (details.spoken_languages || [])
    .map((l) => l.english_name || l.name)
    .filter(Boolean);
  if (spoken.length > 0) return [...new Set(spoken)];

  if (details.original_language) {
    try {
      const name = languageNames.of(details.original_language);
      if (name) return [name];
    } catch {
      return [details.original_language];
    }
  }
  return [];
}

function mergePeopleLists(base = [], extra = [], limit = 12) {
  const map = new Map();
  for (const person of [...base, ...extra]) {
    if (!person?.id) continue;
    const existing = map.get(person.id);
    if (existing) {
      if (typeof person.episodeCount === "number" || typeof existing.episodeCount === "number") {
        existing.episodeCount = (existing.episodeCount || 0) + (person.episodeCount || 0);
      }
      if (!existing.profile_path && person.profile_path) {
        existing.profile_path = person.profile_path;
      }
    } else {
      map.set(person.id, { ...person });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => (b.episodeCount || 0) - (a.episodeCount || 0))
    .slice(0, limit);
}

function parseDetails(item, details) {
  const episodes = details.number_of_episodes || 0;
  const seasons = details.number_of_seasons || 0;
  const { minutes: episodeRuntime, source: runtimeSource } = computeEpisodeRuntime(item, details);
  const runtime = episodes > 0 ? Math.round(episodes * episodeRuntime) : 0;

  const countries = extractCountries(details);
  const languages = extractLanguages(details);
  const networks = [...new Set((details.networks || []).map((n) => n.name).filter(Boolean))];
  const keywords = [
    ...new Set(
      (details.keywords?.results || [])
        .map((k) => String(k.name || "").trim().toLowerCase())
        .filter(Boolean)
    ),
  ].slice(0, 20);

  const creators = (details.created_by || [])
    .slice(0, 5)
    .map((c) => ({
      id: c.id,
      name: c.name,
      profile_path: c.profile_path || null,
    }));

  const directors = (details.aggregate_credits?.crew || [])
    .map((member) => {
      const directorJobs = (member.jobs || []).filter((j) =>
        /^(director|series director|chief director)$/i.test(j.job || "")
      );
      if (directorJobs.length === 0) return null;
      const episodeCount = directorJobs.reduce((sum, j) => sum + (j.episode_count || 0), 0);
      return {
        id: member.id,
        name: member.name,
        profile_path: member.profile_path || null,
        episodeCount: episodeCount || member.total_episode_count || 1,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.episodeCount - a.episodeCount)
    .slice(0, 5)
    .map(({ id, name, profile_path }) => ({ id, name, profile_path }));

  const cast = (details.aggregate_credits?.cast || [])
    .filter((c) => c.name)
    .sort((a, b) => {
      const epDiff = (b.total_episode_count || 0) - (a.total_episode_count || 0);
      if (epDiff !== 0) return epDiff;
      return (a.order ?? 999) - (b.order ?? 999);
    })
    .slice(0, 12)
    .map((c) => ({
      id: c.id,
      name: c.name,
      profile_path: c.profile_path || null,
      character: c.roles?.[0]?.character || "",
      episodeCount: c.total_episode_count || 1,
    }));

  return {
    episodes,
    seasons,
    episodeRuntime,
    runtime,
    runtimeSource,
    countries,
    languages,
    networks,
    keywords,
    creators,
    directors,
    cast,
  };
}

function splitItem(enriched) {
  const {
    synopsis,
    voteCount,
    originalStatus,
    runtimeSource,
    languages,
    creators,
    directors,
    cast,
    keywords,
    ...core
  } = enriched;

  const details = {};
  if (synopsis !== undefined) details.synopsis = synopsis;
  if (voteCount !== undefined) details.voteCount = voteCount;
  if (originalStatus !== undefined) details.originalStatus = originalStatus;
  if (runtimeSource !== undefined) details.runtimeSource = runtimeSource;
  if (languages !== undefined) details.languages = languages;
  if (creators !== undefined) details.creators = creators;
  if (directors !== undefined) details.directors = directors;
  if (cast !== undefined) details.cast = cast;
  if (keywords !== undefined) details.keywords = keywords;

  return { core, details };
}

async function enrichItem(item, existingDetails = {}) {
  // Normalize obvious genre typo while preserving all user genres
  const fixedGenres = item.genres.map((g) => GENRE_TYPO_FIXES[g] || g);
  const mergedInput = { ...existingDetails, ...item };

  if (REFRESH_BACKDROPS && item.tmdbId) {
    const info = await tmdbFetch(`/tv/${item.tmdbId}`);
    const banner = info.backdrop_path ? `${TMDB_BACKDROP_BASE}${info.backdrop_path}` : item.banner;
    const enriched = {
      ...mergedInput,
      genres: fixedGenres,
      banner,
      synopsis: mergedInput.synopsis || info.overview || undefined,
    };
    for (const key of Object.keys(enriched)) {
      if (enriched[key] === undefined) delete enriched[key];
    }
    return {
      enriched,
      warning: info.backdrop_path ? null : `NO BACKDROP: "${item.title}" [id:${item.tmdbId}]`,
      matchedLabel: info.backdrop_path ? `backdrop ${info.backdrop_path}` : "(kept existing banner)",
      skipped: false,
    };
  }

  if (ONLY_MISSING && item.tmdbId && item.runtime !== undefined && Object.keys(existingDetails).length > 0) {
    return { enriched: { ...mergedInput, genres: fixedGenres }, warning: null, skipped: true };
  }

  const { candidate, score } = await findTmdbMatch(item);
  if (!candidate) {
    return {
      enriched: { ...item, genres: fixedGenres },
      warning: `NO MATCH: "${item.title}" (${item.year})`,
      skipped: false,
    };
  }

  const details = await tmdbFetch(`/tv/${candidate.id}`, {
    append_to_response: "keywords,aggregate_credits,season/1",
  });

  let {
    episodes,
    seasons,
    episodeRuntime,
    runtime,
    runtimeSource,
    countries,
    languages,
    networks,
    keywords,
    creators,
    directors,
    cast,
  } = parseDetails(item, details);

  // Merge any linked sequel series (e.g., Naruto + Naruto Shippūden)
  for (const extraId of item.extraTmdbIds || []) {
    const extraDetails = await tmdbFetch(`/tv/${extraId}`, {
      append_to_response: "keywords,aggregate_credits,season/1",
    });
    const extra = parseDetails(item, extraDetails);
    episodes += extra.episodes;
    seasons += extra.seasons;
    runtime += extra.runtime;
    countries = [...new Set([...countries, ...extra.countries])];
    languages = [...new Set([...languages, ...extra.languages])];
    networks = [...new Set([...networks, ...extra.networks])];
    keywords = [...new Set([...keywords, ...extra.keywords])].slice(0, 20);
    creators = mergePeopleLists(creators, extra.creators, 5);
    directors = mergePeopleLists(directors, extra.directors, 5);
    cast = mergePeopleLists(cast, extra.cast, 12);
  }
  if (episodes > 0 && (item.extraTmdbIds || []).length > 0) {
    episodeRuntime = Math.round(runtime / episodes);
  }

  const tmdbRating =
    details.vote_count >= 5 && details.vote_average > 0
      ? Number(details.vote_average.toFixed(1))
      : undefined;

  const warnings = [];
  if (score < 110) {
    warnings.push(
      `LOW SCORE (${Math.round(score)}): "${item.title}" (${item.year}) -> "${candidate.name}" (${candidate.first_air_date?.slice(0, 4) || "?"}) [id:${candidate.id}]`
    );
  }
  if (runtimeSource === "fallback") {
    warnings.push(`FALLBACK RUNTIME (${episodeRuntime}m): "${item.title}"`);
  }
  if (episodes === 0) {
    warnings.push(`0 EPISODES: "${item.title}" [id:${candidate.id}, status:${details.status}]`);
  }

  const banner = details.backdrop_path ? `${TMDB_BACKDROP_BASE}${details.backdrop_path}` : item.banner;

  const enriched = {
    ...item,
    genres: fixedGenres,
    banner,
    synopsis: mergedInput.synopsis || details.overview || undefined,
    tmdbId: details.id,
    tmdbRating,
    voteCount: details.vote_count || 0,
    episodes,
    seasons,
    episodeRuntime,
    runtime,
    runtimeSource,
    originalStatus: details.status || undefined,
    countries,
    languages,
    networks,
    creators,
    directors,
    cast,
    keywords,
  };

  // Strip undefined properties for clean JSON
  for (const key of Object.keys(enriched)) {
    if (enriched[key] === undefined) delete enriched[key];
  }

  return {
    enriched,
    warning: warnings.length > 0 ? warnings.join(" | ") : null,
    matchedLabel: `"${candidate.name}" (${candidate.first_air_date?.slice(0, 4) || "?"})`,
    skipped: false,
  };
}

async function main() {
  const raw = await fs.readFile(WATCHLIST_PATH, "utf8");
  const items = JSON.parse(raw);

  let existingDetailsMap = {};
  try {
    const rawDetails = await fs.readFile(DETAILS_PATH, "utf8");
    existingDetailsMap = JSON.parse(rawDetails);
  } catch {
    existingDetailsMap = {};
  }

  console.log(`Loaded ${items.length} items from watchlist.json`);

  const coreResults = new Array(items.length);
  const detailsMap = {};
  const warnings = [];
  const batchSize = REFRESH_BACKDROPS ? 6 : 3;

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const enrichedBatch = await Promise.all(
      batch.map(async (item, offset) => {
        const existingDetails = existingDetailsMap[String(item.id)] || {};
        try {
          const res = await enrichItem(item, existingDetails);
          if (res.warning) warnings.push(res.warning);
          const tag = res.skipped ? "SKIP" : "OK";
          console.log(
            `[${tag}] ${String(i + offset + 1).padStart(3)}/${items.length} ${item.title} -> ${
              res.skipped ? "(cached)" : res.matchedLabel
            }`
          );
          return res.enriched;
        } catch (err) {
          const msg = `ERROR: "${item.title}" -> ${err.message}`;
          warnings.push(msg);
          console.error(msg);
          return { ...existingDetails, ...item };
        }
      })
    );
    for (let j = 0; j < enrichedBatch.length; j++) {
      const { core, details } = splitItem(enrichedBatch[j]);
      coreResults[i + j] = core;
      if (Object.keys(details).length > 0) {
        detailsMap[String(core.id)] = details;
      }
    }
    if (i + batchSize < items.length) {
      await sleep(REFRESH_BACKDROPS ? 120 : 250);
    }
  }

  const totalMinutes = coreResults.reduce((sum, it) => sum + (it.runtime || 0), 0);
  const totalEpisodes = coreResults.reduce((sum, it) => sum + (it.episodes || 0), 0);
  const matchedCount = coreResults.filter((it) => it.tmdbId).length;
  const backdropCount = coreResults.filter((it) => String(it.banner || "").includes("image.tmdb.org/t/p/w1280")).length;

  console.log("\n=== SUMMARY ===");
  console.log(`Matched: ${matchedCount}/${coreResults.length}`);
  console.log(`TMDB w1280 Backdrops: ${backdropCount}/${coreResults.length}`);
  console.log(`Total Episodes: ${totalEpisodes.toLocaleString()}`);
  console.log(
    `Total Runtime: ${totalMinutes.toLocaleString()} min (${Math.round(totalMinutes / 60).toLocaleString()} hrs / ${(totalMinutes / 1440).toFixed(1)} days)`
  );

  if (warnings.length > 0) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) console.log("  -", w);
  }

  if (!DRY_RUN) {
    await fs.writeFile(WATCHLIST_PATH, JSON.stringify(coreResults, null, 2) + "\n", "utf8");
    await fs.writeFile(DETAILS_PATH, JSON.stringify(detailsMap, null, 2) + "\n", "utf8");
    const coreStat = await fs.stat(WATCHLIST_PATH);
    const detailsStat = await fs.stat(DETAILS_PATH);
    console.log(`\nWrote ${WATCHLIST_PATH} (${(coreStat.size / 1024).toFixed(1)} KB)`);
    console.log(`Wrote ${DETAILS_PATH} (${(detailsStat.size / 1024).toFixed(1)} KB)`);
  } else {
    console.log("\nDry run: files not modified.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
