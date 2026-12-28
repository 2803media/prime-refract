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

const { createSession, resumePoint } = require("./rules.js");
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

test("resume only from a newer position", () => {
  assert.strictEqual(resumePoint(state(0), { position: 1200, updated: 500 }, 100), 1200);
  assert.strictEqual(resumePoint(state(0), { position: 1200, updated: 500 }, 480), null);
  assert.strictEqual(resumePoint(state(1190), { position: 1200, updated: 500 }, 0), null);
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
