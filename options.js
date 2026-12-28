"use strict";

const TEXTS = {
  fr: {
    refractLabel: "Clé personnelle Refract (rfk_…)",
    refractHelp: "Dans Refract : Paramètres, Connexions, Clés personnelles, « Créer une clé ».\nActivez seulement :\n• Voir ta bibliothèque et le statut de chaque titre\n• Voir ce que tu as regardé et quand\n• Marquer des épisodes et des films comme vus\n• Voir ton profil public",
    tmdbLabel: "Clé API TMDB ou jeton de lecture",
    tmdbHelp: "Compte gratuit sur themoviedb.org, puis Paramètres, API.",
    dryRun: "Mode essai : ne rien envoyer à Refract",
    save: "Enregistrer",
    privacy: "Les clés restent dans ce navigateur. L'extension ne parle qu'à TMDB et à Refract.",
    saved: "enregistrée", keep: "Laissez vide pour la garder", ok: "vérifiée et enregistrée",
    refused: "refusée, vérifiez la clé et ses droits", unknown: "impossible à vérifier, enregistrée quand même",
    done: "Réglages enregistrés.",
  },
  en: {
    refractLabel: "Refract personal key (rfk_…)",
    refractHelp: "In Refract: Settings, Connections, Personal keys, \"Create a key\".\nTurn on only:\n• See your library and the status of each title\n• See what you watched and when\n• Mark episodes and movies as watched\n• See your public profile",
    tmdbLabel: "TMDB API key or read access token",
    tmdbHelp: "Free account on themoviedb.org, then Settings, API.",
    dryRun: "Dry run: send nothing to Refract",
    save: "Save",
    privacy: "Keys stay in this browser. The extension only talks to TMDB and Refract.",
    saved: "saved", keep: "Leave empty to keep it", ok: "checked and saved",
    refused: "rejected, check the key and its permissions", unknown: "could not be checked, saved anyway",
    done: "Settings saved.",
  },
};

const field = (id) => document.getElementById(id);

async function show() {
  const values = await chrome.storage.local.get({ language: "fr", refract: "", tmdb: "", dryRun: false });
  const text = TEXTS[values.language];
  field("language").value = values.language;
  field("dryRun").checked = values.dryRun;
  document.documentElement.lang = values.language;
  document.querySelectorAll("[data-text]").forEach((e) => (e.textContent = text[e.dataset.text]));
  for (const account of ["refract", "tmdb"]) {
    field(`${account}State`).textContent = values[account] ? `✓ ${text.saved}` : "";
    field(account).placeholder = values[account] ? text.keep : "";
  }
}

field("language").onchange = async () => {
  await chrome.storage.local.set({ language: field("language").value });
  await show();
};

field("save").onclick = async () => {
  await chrome.storage.local.set({ dryRun: field("dryRun").checked });
  const { language } = await chrome.storage.local.get({ language: "fr" });
  const text = TEXTS[language];
  for (const account of ["refract", "tmdb"]) {
    const value = field(account).value.trim();
    if (!value) continue;
    const result = await chrome.runtime.sendMessage({ type: "check", account, value });
    if (result !== "refused") {
      await chrome.storage.local.set({ [account]: value });
      field(account).value = "";
    }
    await show();
    field(`${account}State`).textContent = text[result] ?? text.unknown;
  }
  field("save").textContent = `✓ ${text.done}`;
  setTimeout(() => (field("save").textContent = text.save), 2000);
};

show();
