// Les règles d'envoi, les mêmes que celles de l'outil VLC.
"use strict";

const WATCHED_AT = 0.9;
const MIN_PLAYED_PROGRESS = 60;  // un coup d'œil ne doit pas écraser la reprise d'un autre appareil
const MIN_PLAYED_WATCHED = 120;  // sauter à la fin ne vaut pas « vu »
const RESUME_GAP = 30;
const CLOCK_MARGIN = 60;

const titleKey = (m) => `${m.title.toLowerCase()}|${m.season ?? ""}|${m.episode ?? ""}`;

// Ce que le lecteur montre est-il assez sûr pour être envoyé ? Une série dont
// l'épisode n'est pas compris n'est surtout pas traitée comme un film.
const usable = (now) => Boolean(now && now.title && (now.season || !now.info));

// Suit la lecture en cours et dit quoi envoyer.
function createSession() {
  let item = null;
  let played = 0;
  let watched = false;
  let sent = null;
  let seen = 0;

  const event = (kind, it, now) => ({
    kind, at: now, title: it.title, season: it.season ?? null, episode: it.episode ?? null,
    position: it.position, duration: it.duration,
  });

  function progress(it, now) {
    if (watched || played < MIN_PLAYED_PROGRESS || it.position === sent
        || it.position >= it.duration * WATCHED_AT) return [];
    sent = it.position;
    return [event("progress", it, now)];
  }

  return {
    // state est ce que rend le lecteur, ou null. now est en secondes.
    update(state, now) {
      const next = usable(state) ? { ...state, key: titleKey(state) } : null;
      let events = [];
      if (item && (!next || next.key !== item.key)) {
        events = progress(item, now);
        item = sent = null;
        played = 0;
        watched = false;
      }
      if (!next) return events;
      const before = item;
      if (before && !before.paused) {
        // Seul le temps réellement lu compte, pas les sauts.
        const moved = next.position - before.position;
        if (moved > 0 && moved <= (now - seen) * 4 + 5) played += Math.min(moved, now - seen);
      }
      item = next;
      seen = now;
      if (!watched && next.position >= next.duration * WATCHED_AT && played >= MIN_PLAYED_WATCHED) {
        watched = true;
        events.push(event("watched", next, now));
      } else if (before && !before.paused && next.paused) {
        events.push(...progress(next, now));
      }
      return events;
    },
    // La page se ferme : dernière position connue.
    leave(now) {
      return this.update(null, now);
    },
  };
}

// Où placer le lecteur d'après Refract, ou null pour ne pas bouger.
function resumePoint(now, found, lastSeen) {
  if (!found || found.updated <= lastSeen + CLOCK_MARGIN) return null;
  if (Math.abs(found.position - now.position) <= RESUME_GAP) return null;
  if (found.position >= now.duration * WATCHED_AT) return null;
  return Math.floor(found.position);
}

if (typeof module !== "undefined") module.exports = { createSession, resumePoint, titleKey, usable };
