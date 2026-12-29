// Garde les envois en attente et parle à TMDB et Refract.
"use strict";

importScripts("rules.js", "api.js", "updates.js");

const STALE_PROGRESS = 6 * 3600;
const REFUSED_RETRY = 3600 * 1000;  // une clé refusée ne redevient pas bonne d'elle-même
const MARKED_KEPT = 500;

const load = () => chrome.storage.local.get(
  { language: "fr", refract: "", tmdb: "", dryRun: false, queue: [], last: "", marked: {}, refused: 0 });
const save = (values) => chrome.storage.local.set(values);

// Une seule opération à la fois : la file ne doit pas être écrite en double.
let chain = Promise.resolve();
const inTurn = (work) => (chain = chain.then(work, work));

const label = (m) => m.season != null ? `${m.title} S${m.season}E${m.episode}` : m.title;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Le dernier événement, montré par la fenêtre de l'icône. tone : ok, wait ou problem.
// Les deux langues sont gardées : la fenêtre choisit à l'affichage.
async function note(tone, title, fr, en) {
  console.log("[prime-refract]", title, fr);
  await save({ last: { tone, title, fr, en, at: Date.now() } });
}

async function flush() {
  const state = await load();
  const queue = state.queue;
  while (queue.length) {
    const event = queue[0];
    const name = label(event);
    if (!state.refract || !state.tmdb) {
      await note("problem", name, "Clés manquantes, ouvrez les réglages", "Missing keys, open the settings");
      break;
    }
    try {
      if (event.kind === "progress" && Date.now() / 1000 - event.at > STALE_PROGRESS) {
        await note("problem", name, "Position trop ancienne, abandonnée", "Position too old, dropped");
      } else if (!(await send(event, state))) {
        await note("problem", name, "Titre non reconnu, rien envoyé", "Title not recognised, nothing sent");
      } else if (event.kind === "watched") {
        await note("ok", name, "Marqué comme vu", "Marked as watched");
      } else {
        await note("ok", name, `Pause à ${clock(event.position)}`, `Paused at ${clock(event.position)}`);
      }
    } catch (error) {
      if ([401, 403].includes(error.status)) {
        const site = error.message.includes("themoviedb") ? "TMDB" : "Refract";
        await save({ refused: Date.now() });
        await note("problem", name, `Clé ${site} refusée, changez-la dans les réglages. L'envoi est gardé`,
          `${site} key rejected, change it in the settings. Nothing is lost`);
        break;
      }
      if (error.retry !== false) {
        await note("wait", name, `Envoi reporté (${error.message})`, `Will retry (${error.message})`);
        break;
      }
      await note("problem", name, `Envoi abandonné (${error.message})`, `Gave up (${error.message})`);
    }
    queue.shift();
    await save({ queue, refused: 0 });
  }
}

// Chaque minute, sauf si la clé vient d'être refusée.
async function retry() {
  const { refused } = await load();
  if (Date.now() - refused >= REFUSED_RETRY) await flush();
}

async function record(event) {
  const state = await load();
  if (state.dryRun) {
    const what = event.kind === "watched" ? null : clock(event.position);
    return note("wait", label(event), `Essai, non envoyé : ${what ?? "vu"}`, `Dry run, not sent: ${what ?? "watched"}`);
  }
  if (alreadyCounted(event, state.marked)) {
    return note("ok", label(event), "Fin d'un film déjà marqué comme vu", "End of a film already marked as watched");
  }
  if (event.kind === "watched") {
    const marked = Object.entries({ ...state.marked, [titleKey(event)]: event.at });
    await save({ marked: Object.fromEntries(marked.sort((a, b) => b[1] - a[1]).slice(0, MARKED_KEPT)) });
  }
  // Une nouvelle position, ou un « vu », remplace la position en attente du même titre.
  const queue = state.queue.filter((e) => !(e.kind === "progress" && titleKey(e) === titleKey(event)));
  queue.push({ ...event, id: crypto.randomUUID() });
  await save({ queue });
  await flush();
}

async function lookUp({ rows }) {
  const state = await load();
  if (!state.refract || !state.tmdb) return { error: "keys" };
  try {
    return { rows: await resolve(rows, state) };
  } catch (error) {
    return { error: error.message };
  }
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
  check,
  resolve: lookUp,
};

chrome.runtime.onMessage.addListener((message, sender, answer) => {
  const handler = handlers[message.type];
  if (!handler || sender.id !== chrome.runtime.id) return false;
  handler(message).then(answer, () => answer(null));
  return true;
});

// Une fois par jour au plus. Un point sur l'icône signale une nouvelle version.
async function checkUpdate() {
  const { checked = 0, latest = "" } = await chrome.storage.local.get(["checked", "latest"]);
  let found = latest;
  if (Date.now() - checked > 24 * 3600 * 1000) {
    found = (await latestVersion()) || latest;
    await save({ checked: Date.now(), latest: found });
  }
  const newer = Boolean(found) && isNewer(found, chrome.runtime.getManifest().version);
  await chrome.action.setBadgeText({ text: newer ? "•" : "" });
}

chrome.alarms.create("retry", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(() => {
  inTurn(retry);
  checkUpdate();
});
// Une nouvelle clé débloque les envois tout de suite.
chrome.storage.onChanged.addListener((changes) => {
  if (changes.refract || changes.tmdb) inTurn(flush);
});
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") chrome.runtime.openOptionsPage();
});
