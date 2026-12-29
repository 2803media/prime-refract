"use strict";

(async () => {
  const { language, last, refract, tmdb, dryRun } = await chrome.storage.local.get(
    { language: "fr", last: "", refract: "", tmdb: "", dryRun: false });
  const tr = (fr, en) => (language === "fr" ? fr : en);
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const settings = document.getElementById("settings");
  settings.textContent = tr("Réglages", "Settings");
  settings.onclick = () => chrome.runtime.openOptionsPage();
  const history = document.getElementById("history");
  history.textContent = tr("Importer l'historique", "Import history");
  history.onclick = () => chrome.tabs.create({ url: "https://www.primevideo.com/settings/watch-history" });
  const notice = document.getElementById("notice");
  notice.textContent = !refract || !tmdb ? tr("Clés manquantes : ouvrez les réglages.", "Missing keys: open the settings.")
    : dryRun ? tr("Mode essai : rien n'est envoyé.", "Dry run: nothing is sent.") : "";

  // Les versions précédentes gardaient une simple phrase : elle n'est plus reprise.
  if (last?.title) {
    const card = document.getElementById("last");
    const minutes = Math.floor((Date.now() - last.at) / 60000);
    const age = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
    const when = minutes < 1 ? tr("à l'instant", "just now")
      : minutes < 60 ? age.format(-minutes, "minute")
        : minutes < 1440 ? age.format(-Math.floor(minutes / 60), "hour") : age.format(-Math.floor(minutes / 1440), "day");
    card.hidden = false;
    card.className = last.tone;
    card.querySelector("strong").textContent = last.title;
    card.querySelector("small").textContent = `${last.detail} · ${when}`;
  }

  const { latest = "" } = await chrome.storage.local.get("latest");
  if (latest && isNewer(latest, chrome.runtime.getManifest().version)) {
    const update = document.getElementById("update");
    update.hidden = false;
    update.firstElementChild.href = RELEASES;
    update.firstElementChild.textContent = tr(`Version ${latest} disponible`, `Version ${latest} available`);
  }

  const state = document.getElementById("state");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const now = await chrome.tabs.sendMessage(tab.id, "state");
    if (!now) state.textContent = tr("Aucune vidéo en lecture.", "No video playing.");
    else if (!now.title) state.textContent = tr("Titre pas encore lu : bougez la souris sur la vidéo.",
      "Title not read yet: move the mouse over the video.");
    else {
      const episode = now.season
        ? tr(`saison ${now.season}, épisode ${now.episode}`, `season ${now.season}, episode ${now.episode}`)
        : now.info ? tr("épisode non compris, rien ne sera envoyé", "episode not understood, nothing will be sent")
          : tr("film", "film");
      state.textContent = `${now.title}\n${episode}\n${clock(now.position)} / ${clock(now.duration)}`;
    }
  } catch {
    state.textContent = tr("Ouvrez Prime Video dans cet onglet, ou rechargez la page.",
      "Open Prime Video in this tab, or reload the page.");
  }
})();
