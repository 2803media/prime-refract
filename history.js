// Import à la demande : l'historique Prime ne dit pas si un épisode a été fini, c'est vous qui cochez.
"use strict";

(() => {
  if (!location.pathname.includes("watch-history")) return;

  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;width:340px;max-height:70vh;" +
    "overflow:auto;background:#101a30;color:#fff;border-radius:10px;padding:14px 16px;font:13px/1.5 system-ui;" +
    "box-shadow:0 8px 30px rgba(0,0,0,.5)";
  let tr = (fr) => fr;

  const make = (tag, text, style = "") => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.style.cssText = style;
    return element;
  };
  const button = (text, work) => {
    const element = make("button", text,
      "margin-top:10px;padding:7px 12px;border:0;border-radius:6px;background:#ffcd56;color:#101a30;font-weight:600;cursor:pointer");
    element.onclick = async () => {
      element.disabled = true;
      await work();
    };
    return element;
  };
  const show = (...children) => panel.replaceChildren(make("strong", "Prime for Refract"), ...children);

  async function readRows() {
    const items = [...document.querySelectorAll('li[data-automation-id^="wh-item"]')];
    for (const item of items) {
      const box = item.querySelector("input[type=checkbox]");
      if (box && !box.checked) box.click();  // déplie la liste des épisodes
    }
    await wait(2000);
    const rows = [];
    for (const item of items) {
      const heading = [...item.querySelectorAll("a")].map((a) => a.textContent.trim()).find(Boolean);
      const date = item.closest("ul")?.parentElement?.querySelector(':scope > [data-automation-id^="wh-date"]');
      const at = date && parseDay(date.textContent, Date.now() / 1000);
      if (!heading || !at) continue;
      if (!item.querySelector("input[type=checkbox]")) rows.push({ title: heading, at });
      else {
        for (const line of item.querySelectorAll('[data-automation-id^="wh-episode"] p')) {
          const label = parseLabel(line.textContent);
          if (label) rows.push({ ...parseShow(heading), number: label.number, name: label.name, series: true, at });
        }
      }
    }
    return rows;
  }

  const describe = (row) => row.series
    ? `${row.title}, ${row.season ? `S${row.season}E${row.episode ?? row.number}` : `E${row.number}`} ${row.name}`
    : row.title;

  async function prepare() {
    show(make("p", tr("Lecture de l'historique affiché…", "Reading the history shown…")));
    const rows = await readRows();
    if (!rows.length) return start(tr("Rien à lire sur cette page.", "Nothing to read on this page."));
    show(make("p", tr(`Recherche de ${rows.length} titres…`, `Looking up ${rows.length} titles…`)));
    const answer = await chrome.runtime.sendMessage({ type: "resolve", rows });
    if (!answer || answer.error) {
      return start(tr("Recherche impossible : vérifiez les clés dans les réglages.",
        "Lookup failed: check the keys in the settings.") + (answer?.error ? ` (${answer.error})` : ""));
    }
    list(answer.rows);
  }

  function list(rows) {
    const fresh = rows.filter((r) => r.status === "new");
    const count = (status) => rows.filter((r) => r.status === status).length;
    const boxes = fresh.map((row) => {
      const line = make("label", "", "display:flex;gap:8px;margin-top:8px;cursor:pointer");
      const box = make("input", "");
      box.type = "checkbox";
      line.append(box, make("span", `${describe(row)} · ${new Date(row.at * 1000).toLocaleDateString()}`));
      return { row, box, line };
    });
    const unknown = rows.filter((r) => r.status === "unknown");
    show(
      make("p", fresh.length
        ? tr("Cochez uniquement ce que vous avez vraiment terminé.", "Tick only what you really finished.")
        : tr("Rien de nouveau à envoyer.", "Nothing new to send.")),
      ...boxes.map((b) => b.line),
      make("p", tr(`Déjà dans Refract : ${count("already")}. Non reconnus : ${unknown.length}.`,
        `Already in Refract: ${count("already")}. Not recognised: ${unknown.length}.`), "opacity:.7"),
      ...unknown.slice(0, 10).map((r) => make("div", describe(r), "opacity:.5")),
      ...(fresh.length ? [button(tr("Envoyer comme vus", "Send as watched"), () => send(boxes.filter((b) => b.box.checked)))] : []),
    );
  }

  async function send(chosen) {
    let done = 0;
    for (const { row } of chosen) {
      show(make("p", tr(`Envoi ${++done} sur ${chosen.length}…`, `Sending ${done} of ${chosen.length}…`)));
      const { title, season, episode, tmdb, at } = row;
      await chrome.runtime.sendMessage({ type: "event", event: { kind: "watched", title, season, episode, tmdb, at } });
    }
    const { dryRun, queue } = await chrome.storage.local.get({ dryRun: false, queue: [] });
    start(!chosen.length ? tr("Rien n'était coché.", "Nothing was ticked.")
      : dryRun ? tr("Mode essai : rien n'a été envoyé.", "Dry run: nothing was sent.")
        : queue.length ? tr(`${queue.length} envois en attente, nouvel essai automatique.`, `${queue.length} waiting, will retry.`)
          : tr(`Terminé : ${chosen.length} traités.`, `Done: ${chosen.length} processed.`));
  }

  function start(message) {
    show(
      make("p", message || tr(
        "Faites défiler pour charger plus d'historique, puis préparez l'import.",
        "Scroll to load more history, then prepare the import.")),
      button(tr("Préparer l'import", "Prepare import"), prepare),
    );
  }

  chrome.storage.local.get({ language: "fr" }).then(({ language }) => {
    tr = (fr, en) => (language === "fr" ? fr : en);
    document.body.append(panel);
    start();
  });
})();
