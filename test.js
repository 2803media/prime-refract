const test = require("node:test");
const assert = require("node:assert");
const { parseEpisode, createReader } = require("./reader.js");

test("episode labels", () => {
  for (const text of ["S.1 Ép.4 Le Roi de Maridunum", "Season 1, Ep. 4 The King", "S1 E4 The King", "Saison 1 Épisode 4"])
    assert.deepStrictEqual(parseEpisode(text), { season: 1, episode: 4 }, text);
  assert.strictEqual(parseEpisode("Le Roi de Maridunum"), null);
});

function page(video, texts) {
  const player = {
    querySelectorAll: () => [video],
    querySelector: (selector) => (texts[selector] ? { textContent: texts[selector] } : null),
  };
  return { querySelector: () => player };
}

test("title is kept while controls are hidden, forgotten on a new video", () => {
  const read = createReader();
  const video = { currentSrc: "a", duration: 3902, currentTime: 48, paused: false };
  const shown = { ".atvwebplayersdk-title-text": "Show", ".atvwebplayersdk-episode-info": "S.1 Ép.4 X" };
  assert.strictEqual(read(page(video, shown)).episode, 4);
  assert.strictEqual(read(page(video, {})).episode, 4);
  assert.strictEqual(read(page({ ...video, currentSrc: "b" }, {})).title, undefined);
  assert.strictEqual(read(page({ ...video, duration: 90 }, shown)), null);
});

const { createSession } = require("./rules.js");
const api = require("./api.js");

const state = (position, extra = {}) =>
  ({ title: "Show", season: 1, episode: 4, info: "S.1 Ép.4", position, duration: 3900, paused: false, ...extra });

function play(session, from, seconds, start = 0) {
  const events = [];
  for (let s = 0; s <= seconds; s += 1) events.push(...session.update(state(from + s), start + s));
  return events;
}

test("pause sends one position", () => {
  const session = createSession();
  play(session, 0, 100);
  assert.deepStrictEqual(session.update(state(100, { paused: true }), 101).map((e) => e.kind), ["progress"]);
  assert.deepStrictEqual(session.update(state(100, { paused: true }), 102), []);
});

test("watched once, then nothing", () => {
  const session = createSession();
  assert.deepStrictEqual(play(session, 3400, 200).map((e) => e.kind), ["watched"]);
  assert.deepStrictEqual(session.leave(300), []);
});

test("next episode sends the previous position, a jump to the end is not watched", () => {
  const session = createSession();
  play(session, 0, 100);
  const events = session.update(state(3800, { episode: 5 }), 101);
  assert.deepStrictEqual(events.map((e) => [e.kind, e.episode]), [["progress", 4]]);
  assert.deepStrictEqual(session.leave(102), []);
});

test("an unreadable episode is never taken for a film", () => {
  const session = createSession();
  for (let s = 0; s < 100; s += 1) session.update(state(s, { season: undefined, episode: undefined }), s);
  assert.deepStrictEqual(session.leave(101), []);
});

test("sending a watched episode", async () => {
  const calls = [];
  global.fetch = async (url, { method }) => {
    calls.push(`${method} ${url.split("?")[0].replace(/^https:\/\/[^/]+/, "")}`);
    const body = url.includes("themoviedb") ? { results: [{ id: 7, name: "Show" }] } : { data: [{ ids: { refract: "r" } }] };
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  assert.ok(await api.send({ kind: "watched", at: 0, title: "Show", season: 1, episode: 4 }, { tmdb: "k", refract: "k" }));
  assert.deepStrictEqual(calls, ["GET /3/search/tv", "GET /v1/search/tmdb/7",
    "PUT /v1/history/episodes/r/1/4", "DELETE /v1/progress/episodes/r/1/4"]);
});

test("controls are shown to read an unknown title, three times at most", () => {
  const vm = require("vm");
  const fs = require("fs");
  let tick;
  let moves = 0;
  const video = { duration: 3900, currentTime: 10, currentSrc: "a", paused: false,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }), dispatchEvent: () => moves++ };
  const player = { querySelectorAll: () => [video], querySelector: () => null };
  const context = vm.createContext({
    document: { querySelector: () => player, querySelectorAll: () => [video], elementFromPoint: () => null },
    chrome: { runtime: { id: "x", sendMessage: async () => null, onMessage: { addListener() {} } } },
    MouseEvent: class {}, window: {}, addEventListener() {}, clearInterval() {},
    setInterval: (work) => (tick = work), setTimeout: (work) => work(),
  });
  for (const file of ["reader.js", "rules.js", "content.js"]) vm.runInContext(fs.readFileSync(`${__dirname}/${file}`, "utf8"), context);
  for (let s = 0; s < 2; s++) tick();
  assert.strictEqual(moves, 0);
  for (let s = 0; s < 120; s++) tick();
  assert.strictEqual(moves, 9);
});

const parse = require("./history-parse.js");

test("history texts", () => {
  assert.deepStrictEqual(parse.parseShow("Blade Runner 2099 - Saison 1"), { title: "Blade Runner 2099", season: 1 });
  assert.deepStrictEqual(parse.parseShow("The Terminal List - S2"), { title: "The Terminal List", season: 2 });
  assert.deepStrictEqual(parse.parseShow("Le Charles Saison 1"), { title: "Le Charles", season: 1 });
  assert.deepStrictEqual(parse.parseShow("Les Experts"), { title: "Les Experts" });
  assert.deepStrictEqual(parse.parseLabel("Épisode 4: Le Roi de Maridunum"), { number: 4, name: "Le Roi de Maridunum" });
  assert.strictEqual(parse.parseDay("28 décembre 2026", 4e9), new Date(2026, 11, 28, 12).getTime() / 1000);
  assert.strictEqual(parse.parseDay("December 20, 2026", 4e9), new Date(2026, 11, 20, 12).getTime() / 1000);
});

test("history rows find their season and known ones are flagged", async () => {
  global.fetch = async (url) => {
    const path = new URL(url).pathname;
    const body = path.endsWith("/search/tv") ? { results: [{ id: 7, name: "Show" }] }
      : path.endsWith("/tv/7") ? { seasons: [{ season_number: 1 }, { season_number: 2 }] }
      : path.includes("/season/") ? { episodes: [{ episode_number: 3, name: path.endsWith("/2") ? "Deux" : "Un" }] }
      : path.endsWith("/history/episodes") ? { data: [{ show: { ids: { tmdb: 7 } }, episode: { season: 1, number: 3 } }] }
      : { data: [] };
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  const row = (name) => ({ title: "Show", series: true, number: 3, name, at: 0 });
  const rows = await api.resolve([row("Deux"), row("Un"), row("Épisode 3")], { tmdb: "k", refract: "k" });
  assert.deepStrictEqual(rows.map((r) => [r.status, r.season]), [["new", 2], ["already", 1], ["unknown", undefined]]);
});

const updates = require("./updates.js");

test("version comparison and release lookup", async () => {
  assert.ok(updates.isNewer("1.10.0", "1.9.3"));
  assert.ok(updates.isNewer("v1.0.1", "1.0.0"));
  assert.ok(!updates.isNewer("1.0", "1.0.0"));
  global.fetch = async () => ({ ok: true, json: async () => ({ tag_name: "v1.2.0" }) });
  assert.strictEqual(await updates.latestVersion(), "1.2.0");
  global.fetch = async () => ({ ok: false });
  assert.strictEqual(await updates.latestVersion(), "");
});

test("a copy left behind by a reload of the extension stays quiet", async () => {
  const vm = require("vm");
  const fs = require("fs");
  let leave;
  let tick;
  const video = { duration: 3900, currentTime: 0, currentSrc: "a", paused: false };
  const nodes = { ".atvwebplayersdk-title-text": { textContent: "Show" } };
  const player = { querySelectorAll: () => [video], querySelector: (s) => nodes[s] || null };
  let cleared = false;
  const chrome = { runtime: { id: "x", onMessage: { addListener() {} },
    sendMessage: () => { throw new Error("Extension context invalidated."); } } };
  const context = vm.createContext({
    chrome, document: { querySelector: () => player }, clearInterval: () => (cleared = true),
    setInterval: (work) => (tick = work), addEventListener: (name, work) => (leave = work),
  });
  let now = 1000000;
  context.Date = { now: () => (now += 1000) };
  for (const file of ["reader.js", "rules.js", "content.js"]) vm.runInContext(fs.readFileSync(`${__dirname}/${file}`, "utf8"), context);
  for (let s = 0; s < 100; s++) { video.currentTime = s; tick(); }
  delete chrome.runtime.id;
  assert.doesNotThrow(() => leave());
  tick();
  assert.ok(cleared);
  await new Promise((done) => setImmediate(done));
});
