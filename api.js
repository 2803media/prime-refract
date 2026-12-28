// TMDB et Refract. Les clés ne sont jamais journalisées.
"use strict";

const REFRACT = "https://getrefract.app/v1";
const TMDB = "https://api.themoviedb.org/3";

// retry : échec passager, l'envoi est gardé. Sinon réessayer ne servirait à rien.
class ApiError extends Error {
  constructor(message, retry, status) {
    super(message);
    this.retry = retry;
    this.status = status;
  }
}

async function call(url, { method = "GET", headers = {}, body } = {}) {
  let answer;
  try {
    answer = await fetch(url, {
      method,
      headers: body ? { ...headers, "Content-Type": "application/json" } : headers,
      body: body && JSON.stringify(body),
      credentials: "omit",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new ApiError(`network: ${error.name}`, true);
  }
  if (!answer.ok) {
    if (method === "DELETE" && answer.status === 404) return {};
    const retry = [401, 403, 408, 409, 429].includes(answer.status) || answer.status >= 500;
    throw new ApiError(`${new URL(url).host} HTTP ${answer.status}`, retry, answer.status);
  }
  const text = await answer.text();
  return text.trim() ? JSON.parse(text) : {};
}

const plain = (title) => (title || "").toLowerCase().replace(/&/g, " and ")
  .normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");

// L'identifiant TMDB si un seul résultat correspond sans ambiguïté, sinon null.
function pick(results, series, title) {
  const names = series ? ["name", "original_name"] : ["title", "original_title"];
  const wanted = plain(title);
  if (!wanted) return null;
  let exact = results.filter((r) => names.some((name) => plain(r[name]) === wanted));
  if (exact.length > 1) {
    const known = exact.filter((r) => r.vote_count >= 50);
    if (known.length === 1) exact = known;
  }
  return exact.length === 1 ? exact[0].id : null;
}

function tmdbAccess(key) {
  return key.length > 40
    ? { headers: { Authorization: `Bearer ${key}` }, query: {} }
    : { headers: {}, query: { api_key: key } };
}

async function tmdbId(media, key) {
  const series = media.season != null;
  const { headers, query } = tmdbAccess(key);
  for (const language of ["fr-FR", "en-US"]) {
    const search = new URLSearchParams({ ...query, query: media.title, language });
    const found = pick((await call(`${TMDB}/search/${series ? "tv" : "movie"}?${search}`, { headers })).results || [],
      series, media.title);
    if (found) return found;
  }
  return null;
}

const refract = (key, path, options = {}) =>
  call(`${REFRACT}/${path}`, { ...options, headers: { Authorization: `Bearer ${key}`, ...options.headers } });

// Numéro de saison et d'épisode d'une ligne d'historique, ou null si ce n'est pas sûr.
async function findEpisode(row, tmdb, key, cache) {
  const { headers, query } = tmdbAccess(key);
  const get = (path, language) => (cache[`${path} ${language}`] ??=
    call(`${TMDB}/${path}?${new URLSearchParams({ ...query, language })}`, { headers }));
  const seasons = ((await get(`tv/${tmdb}`, "fr-FR")).seasons || [])
    .map((s) => s.season_number).filter((n) => n > 0 && (!row.season || n === row.season));
  // Un nom comme « Épisode 4 » ne distingue pas les saisons.
  const named = plain(row.name) && !/^(episode|épisode)\d*$/.test(plain(row.name));
  if (named) {
    for (const language of ["fr-FR", "en-US"]) {
      const matches = [];
      for (const season of seasons) {
        for (const e of (await get(`tv/${tmdb}/season/${season}`, language)).episodes || []) {
          if (plain(e.name) === plain(row.name)) matches.push({ season, episode: e.episode_number });
        }
      }
      const same = matches.filter((m) => m.episode === row.number);
      if (same.length === 1) return same[0];
      if (matches.length === 1) return matches[0];
    }
  }
  return seasons.length === 1 ? { season: seasons[0], episode: row.number } : null;
}

async function watchedKeys(key) {
  const keys = new Set();
  for (const kind of ["episodes", "movies"]) {
    let cursor = "";
    for (let page = 0; page < 30; page++) {
      const answer = await refract(key, `history/${kind}?limit=200${cursor}`);
      for (const e of answer.data || []) {
        if (kind === "movies") keys.add(`m${e.movie?.ids?.tmdb}`);
        else keys.add(`s${e.show?.ids?.tmdb}/${e.episode?.season}/${e.episode?.number}`);
      }
      if (!answer.has_more) break;
      cursor = `&cursor=${encodeURIComponent(answer.next_cursor)}`;
    }
  }
  return keys;
}

// Classe chaque ligne d'historique : nouvelle, déjà dans Refract ou non reconnue.
async function resolve(rows, keys) {
  const watched = await watchedKeys(keys.refract);
  const ids = {};
  const cache = {};
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const media = { title: row.title, season: row.series ? row.season || 0 : undefined };
    const tmdb = await (ids[`${row.series ? "s" : "m"} ${row.title}`] ??= tmdbId(media, keys.tmdb));
    const place = tmdb && row.series ? await findEpisode(row, tmdb, keys.tmdb, cache) : null;
    if (!tmdb || (row.series && !place)) {
      out.push({ ...row, status: "unknown" });
      continue;
    }
    const id = row.series ? `s${tmdb}/${place.season}/${place.episode}` : `m${tmdb}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ ...row, ...place, tmdb, status: watched.has(id) ? "already" : "new" });
  }
  return out;
}

// Vrai si envoyé, faux si le titre n'est pas reconnu.
async function send(event, keys) {
  const tmdb = event.tmdb || (await tmdbId(event, keys.tmdb));
  if (!tmdb) return false;
  const series = event.season != null;
  const found = await refract(keys.refract, `search/tmdb/${tmdb}?type=${series ? "show" : "movie"}`);
  const id = found.data?.[0]?.ids?.refract;
  if (!id) return false;
  const path = series ? `episodes/${id}/${event.season}/${event.episode}` : `movies/${id}`;
  if (event.kind === "progress") {
    await refract(keys.refract, `progress/${path}`, {
      method: "PUT",
      body: { position_seconds: event.position, duration_seconds: event.duration, state: "paused" },
    });
    return true;
  }
  const watched_at = new Date(event.at * 1000).toISOString().replace(/\.\d+Z$/, "Z");
  if (series) await refract(keys.refract, `history/${path}`, { method: "PUT", body: { watched_at } });
  else {
    await refract(keys.refract, "history/movies",
      { method: "POST", headers: { "Idempotency-Key": event.id }, body: { movie_id: id, watched_at } });
  }
  // Enregistrer un visionnage ne retire pas la position de reprise.
  await refract(keys.refract, `progress/${path}`, { method: "DELETE" });
  return true;
}

// Vérifie une clé à la saisie.
async function checkKey(account, value) {
  if (account === "refract") {
    const me = await refract(value, "me");
    await refract(value, "search/tmdb/27205?type=movie");
    await refract(value, "history/movies?limit=1");
    return me.display_name || me.username || "";
  } else {
    const { headers, query } = tmdbAccess(value);
    await call(`${TMDB}/configuration?${new URLSearchParams(query)}`, { headers });
  }
}

if (typeof module !== "undefined") module.exports = { ApiError, pick, send, resolve, checkKey };
