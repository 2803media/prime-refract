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
