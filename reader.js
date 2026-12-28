// Lit le lecteur Prime Video : titre, saison, épisode, position. Rien n'est envoyé.
"use strict";

// « S.1 Ép.4 Le Roi de Maridunum », « Season 1, Ep. 4 … », « S1 E4 … »
const EPISODE = /(?:Saison|Season|S\.?)\s*(\d{1,2})\s*[,·:-]?\s*(?:Épisode|Episode|Ép\.?|Ep\.?|É|E)\s*(\d{1,3})/i;
const MIN_DURATION = 300; // plus court : bande-annonce

function parseEpisode(text) {
  const found = EPISODE.exec(text || "");
  return found ? { season: Number(found[1]), episode: Number(found[2]) } : null;
}

// Le titre n'est dans la page que lorsque les commandes sont affichées : on le garde,
// et on l'oublie dès que la vidéo change, pour ne pas attribuer un épisode au suivant.
function createReader() {
  let video = null;
  let titles = null;
  let previous = 0;

  return function read(root) {
    const player = root.querySelector("#dv-web-player");
    const found = player && [...player.querySelectorAll("video")].find((v) => v.duration > MIN_DURATION);
    if (!found) {
      video = titles = null;
      previous = 0;
      return null;
    }
    const signature = `${found.currentSrc}|${Math.round(found.duration)}`;
    // Retour au tout début après plusieurs minutes : sans doute l'épisode suivant.
    const restarted = found.currentTime < 30 && previous > MIN_DURATION;
    previous = found.currentTime;
    if (signature !== video || restarted) {
      video = signature;
      titles = null;
    }
    const title = player.querySelector(".atvwebplayersdk-title-text")?.textContent.trim();
    if (title) {
      const info = player.querySelector(".atvwebplayersdk-episode-info")?.textContent.trim() || "";
      titles = { title, info, ...parseEpisode(info) };
    }
    return {
      ...titles,
      position: Math.round(found.currentTime),
      duration: Math.round(found.duration),
      paused: found.paused,
    };
  };
}

if (typeof module !== "undefined") module.exports = { parseEpisode, createReader };
