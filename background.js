// Garde les envois en attente et parle à TMDB et Refract.
"use strict";

importScripts("rules.js", "api.js");

const STALE_PROGRESS = 6 * 3600;

const load = () => chrome.storage.local.get(
  { language: "fr", refract: "", tmdb: "", dryRun: false, queue: [], seen: {}, last: "" });
const save = (values) => chrome.storage.local.set(values);

// Une seule opération à la fois : la file ne doit pas être écrite en double.
let chain = Promise.resolve();
const inTurn = (work) => (chain = chain.then(work, work));

const label = (m) => m.season != null ? `${m.title} S${m.season}E${m.episode}` : m.title;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

async function note(fr, en) {
  const { language } = await load();
  const text = language === "fr" ? fr : en;
  console.log("[prime-refract]", text);
  await save({ last: text });
}

async function flush() {
  const state = await load();
  const queue = state.queue;
  while (queue.length) {
    const event = queue[0];
    const name = label(event);
    if (!state.refract || !state.tmdb) {
      await note("Clés manquantes : ouvrez les réglages.", "Missing keys: open the settings.");
      break;
    }
    try {
      if (event.kind === "progress" && Date.now() / 1000 - event.at > STALE_PROGRESS) {
        await note(`Position trop ancienne, abandonnée : ${name}`, `Position too old, dropped: ${name}`);
      } else if (!(await send(event, state))) {
        await note(`Titre non reconnu, rien envoyé : ${name}`, `Title not recognised, nothing sent: ${name}`);
      } else if (event.kind === "watched") {
        await note(`Envoyé : ${name}, vu`, `Sent: ${name}, watched`);
      } else {
        await note(`Envoyé : ${name}, reprise à ${clock(event.position)}`,
          `Sent: ${name}, resume at ${clock(event.position)}`);
      }
    } catch (error) {
      if (error.retry !== false) {
        await note(`Envoi reporté pour ${name} (${error.message})`, `Will retry ${name} (${error.message})`);
        break;
      }
      await note(`Envoi abandonné pour ${name} (${error.message})`, `Gave up sending ${name} (${error.message})`);
    }
    queue.shift();
    await save({ queue });
  }
}

async function record(event) {
  const state = await load();
  if (state.dryRun) {
    return note(`Essai, non envoyé : ${label(event)}, ${event.kind === "watched" ? "vu" : clock(event.position)}`,
      `Dry run, not sent: ${label(event)}, ${event.kind === "watched" ? "watched" : clock(event.position)}`);
  }
  // Une nouvelle position, ou un « vu », remplace la position en attente du même titre.
  const queue = state.queue.filter((e) => !(e.kind === "progress" && titleKey(e) === titleKey(event)));
  queue.push({ ...event, id: crypto.randomUUID() });
  await save({ queue });
  await flush();
}

async function resume(now) {
  const state = await load();
  const key = titleKey(now);
  // Une position encore en attente ici est plus récente que celle de Refract.
  if (!state.refract || !state.tmdb || state.queue.some((e) => titleKey(e) === key)) return null;
  try {
    const tmdb = await tmdbId(now, state.tmdb);
    const found = tmdb && (await refractResume(now, tmdb, state.refract));
    const position = resumePoint(now, found, state.seen[key] || 0);
    if (position === null) return null;
    if (state.dryRun) {
      await note(`Essai : reprise proposée à ${clock(position)}`, `Dry run: would resume at ${clock(position)}`);
      return null;
    }
    await note(`Reprise depuis Refract à ${clock(position)} : ${label(now)}`,
      `Resumed from Refract at ${clock(position)}: ${label(now)}`);
    return position;
  } catch (error) {
    await note(`Reprise impossible (${error.message})`, `Could not resume (${error.message})`);
    return null;
  }
}

async function remember(media) {
  const { seen, dryRun } = await load();
  if (dryRun) return;
  seen[titleKey(media)] = Date.now() / 1000;
  const recent = Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 500);
  await save({ seen: Object.fromEntries(recent) });
}

// Sans valeur, vérifie la clé déjà enregistrée.
async function check({ account, value }) {
  try {
    const name = await checkKey(account, value || (await load())[account]);
    return { result: "ok", name };
  } catch (error) {
    return { result: [401, 403].includes(error.status) ? "refused" : "unknown" };
  }
}

const handlers = {
  event: (m) => inTurn(() => record(m.event)),
  resume: (m) => inTurn(() => resume(m.now)),
  seen: (m) => inTurn(() => remember(m.now)),
  check,
};

chrome.runtime.onMessage.addListener((message, sender, answer) => {
  const handler = handlers[message.type];
  if (!handler || sender.id !== chrome.runtime.id) return false;
  handler(message).then(answer, () => answer(null));
  return true;
});

chrome.alarms.create("retry", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(() => inTurn(flush));
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
});
