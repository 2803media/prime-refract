"use strict";

const TEXTS = {
  fr: {
    refractLabel: "Clé personnelle Refract (rfk_…)",
    refractHelp: "Dans Refract : Paramètres, Connexions, Clés personnelles, « Créer une clé ». Activez seulement :",
    right1: "Voir ta bibliothèque et le statut de chaque titre",
    right2: "Voir ce que tu as regardé et quand",
    right3: "Marquer des épisodes et des films comme vus",
    right4: "Voir ton profil public",
    openRefract: "Ouvrir Refract", openTmdb: "Ouvrir la page API de TMDB",
    tmdbLabel: "Clé API TMDB ou jeton de lecture",
    tmdbHelp: "Compte gratuit sur themoviedb.org, puis Paramètres, API.",
    dryRun: "Mode essai : ne rien envoyer à Refract",
    save: "Enregistrer",
    privacy: "Les clés restent dans ce navigateur. L'extension ne parle qu'à TMDB, à Refract et à GitHub (nouvelles versions).",
    keep: "Clé enregistrée. Laissez vide pour la garder", done: "Réglages enregistrés.",
    ok: "✓ clé valide", refused: "✗ clé refusée, vérifiez-la et ses droits", unknown: "? impossible à vérifier pour le moment",
    missing: "Pas de clé", checking: "Vérification…",
    ready: (name) => `✓ Tout est prêt. Compte Refract connecté${name ? ` : ${name}` : ""}.`,
    problem: "✗ Pas encore configuré : voyez les clés signalées ci-dessous.",
    dry: " Mode essai : rien ne sera envoyé.",
  },
  en: {
    refractLabel: "Refract personal key (rfk_…)",
    refractHelp: "In Refract: Settings, Connections, Personal keys, \"Create a key\". Turn on only:",
    right1: "See your library and the status of each title",
    right2: "See what you watched and when",
    right3: "Mark episodes and movies as watched",
    right4: "See your public profile",
    openRefract: "Open Refract", openTmdb: "Open the TMDB API page",
    tmdbLabel: "TMDB API key or read access token",
    tmdbHelp: "Free account on themoviedb.org, then Settings, API.",
    dryRun: "Dry run: send nothing to Refract",
    save: "Save",
    privacy: "Keys stay in this browser. The extension only talks to TMDB, Refract and GitHub (new versions).",
    keep: "Key saved. Leave empty to keep it", done: "Settings saved.",
    ok: "✓ valid key", refused: "✗ key rejected, check it and its permissions", unknown: "? cannot be checked right now",
    missing: "No key", checking: "Checking…",
    ready: (name) => `✓ All set. Refract account connected${name ? `: ${name}` : ""}.`,
    problem: "✗ Not set up yet: see the keys flagged below.",
    dry: " Dry run: nothing will be sent.",
  },
};

const field = (id) => document.getElementById(id);

// Affiche la page, puis vérifie les clés enregistrées. refused : clés saisies à l'instant et rejetées.
async function show(refused = []) {
  const values = await chrome.storage.local.get({ language: "fr", refract: "", tmdb: "", dryRun: false });
  const text = TEXTS[values.language];
  field("language").value = values.language;
  field("dryRun").checked = values.dryRun;
  document.documentElement.lang = values.language;
  document.querySelectorAll("[data-text]").forEach((e) => (e.textContent = text[e.dataset.text]));

  const status = field("status");
  status.className = "";
  status.textContent = text.checking;
  let ready = true;
  let name = "";
  for (const account of ["refract", "tmdb"]) {
    field(account).placeholder = values[account] ? text.keep : "";
    const answer = refused.includes(account) ? { result: "refused" }
      : values[account] ? await chrome.runtime.sendMessage({ type: "check", account }) : { result: "missing" };
    const result = answer?.result ?? "unknown";
    field(`${account}State`).textContent = text[result];
    field(`${account}State`).className = `state ${result}`;
    ready = ready && result === "ok";
    if (answer?.name) name = answer.name;
  }
  status.className = ready ? "ready" : "problem";
  status.textContent = (ready ? text.ready(name) : text.problem) + (values.dryRun ? text.dry : "");
}

field("language").onchange = async () => {
  await chrome.storage.local.set({ language: field("language").value });
  await show();
};

field("save").onclick = async () => {
  await chrome.storage.local.set({ dryRun: field("dryRun").checked });
  const { language } = await chrome.storage.local.get({ language: "fr" });
  const text = TEXTS[language];
  const refused = [];
  for (const account of ["refract", "tmdb"]) {
    const value = field(account).value.trim();
    if (!value) continue;
    const answer = await chrome.runtime.sendMessage({ type: "check", account, value });
    if (answer?.result === "refused") refused.push(account);
    else {
      await chrome.storage.local.set({ [account]: value });
      field(account).value = "";
    }
  }
  await show(refused);
  field("save").textContent = `✓ ${text.done}`;
  setTimeout(() => (field("save").textContent = text.save), 2000);
};

field("version").textContent = `Version ${chrome.runtime.getManifest().version}`;
show();
