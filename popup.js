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
  document.getElementById("version").textContent = `Version ${chrome.runtime.getManifest().version}`;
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
    card.querySelector("small").textContent = `${(language === "fr" ? last.fr : last.en) ?? last.detail} · ${when}`;
  }

  const { latest = "" } = await chrome.storage.local.get("latest");
  if (latest && isNewer(latest, chrome.runtime.getManifest().version)) {
    const update = document.getElementById("update");
    update.hidden = false;
    update.firstElementChild.href = RELEASES;
    update.firstElementChild.textContent = tr(`Version ${latest} disponible`, `Version ${latest} available`);
  }

  const state = document.getElementById("state");
  const card = document.getElementById("now");
  const set = (selector, text) => (card.querySelector(selector).textContent = text);

  const say = (text) => {
    card.hidden = true;
    state.hidden = false;
    state.textContent = text;
  };

  async function refresh() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    let now;
    try {
      now = await chrome.tabs.sendMessage(tab.id, "state");
    } catch {
      return say(tr("Ouvrez Prime Video dans cet onglet, ou rechargez la page.",
        "Open Prime Video in this tab, or reload the page."));
    }
    if (!now) return say(tr("Aucune vidéo en lecture.", "No video playing."));
    if (!now.title) {
      return say(tr("Titre pas encore lu : bougez la souris sur la vidéo.", "Title not read yet: move the mouse over the video."));
    }
    state.hidden = true;
    card.hidden = false;
    card.className = now.paused ? "paused" : "";
    set(".status", now.paused ? tr("En pause", "Paused") : tr("En lecture", "Playing"));
    set("strong", now.title);
    set(".episode", now.season
      ? tr(`Saison ${now.season}, épisode ${now.episode}`, `Season ${now.season}, episode ${now.episode}`)
      : now.info ? tr("Épisode non compris, rien ne sera envoyé", "Episode not understood, nothing will be sent")
        : tr("Film", "Film"));
    card.querySelector(".bar i").style.width = `${Math.min(100, (100 * now.position) / now.duration)}%`;
    set(".times span:first-child", clock(now.position));
    set(".times span:last-child", clock(now.duration));
  }

  await refresh();
  setInterval(refresh, 1000);
})();
