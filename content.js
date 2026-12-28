"use strict";

// Étiquette en haut à gauche, pour vérifier à l'œil ce qui est lu.
(() => {
  const read = createReader();
  const badge = document.createElement("div");
  badge.style.cssText =
    "position:fixed;top:90px;left:16px;z-index:2147483647;pointer-events:none;" +
    "background:rgba(0,0,0,.75);color:#fff;font:13px/1.5 system-ui;padding:8px 12px;border-radius:8px;white-space:pre";
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  let last = "";

  setInterval(() => {
    const now = read(document);
    if (!now) return badge.remove();
    const episode = now.season ? `saison ${now.season}, épisode ${now.episode}` : now.info || "film";
    const what = now.title ? `${now.title}\n${episode}` : "titre pas encore lu : bougez la souris";
    badge.textContent =
      `Refract (prototype, rien n'est envoyé)\n${what}\n` +
      `${clock(now.position)} sur ${clock(now.duration)}${now.paused ? ", en pause" : ""}`;
    const host = document.fullscreenElement || document.body;
    if (badge.parentElement !== host) host.appendChild(badge);
    const key = `${now.title}|${now.info}|${now.paused}`;
    if (key !== last) console.log("[prime-refract]", now);
    last = key;
  }, 1000);
})();
