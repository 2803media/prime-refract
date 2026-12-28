// Comprend les textes de la page « Historique de lecture » de Prime Video.
"use strict";

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre",
  "novembre", "decembre", "january", "february", "march", "april", "may", "june", "july", "august", "september",
  "october", "november", "december"];

// « Show - Saison 1 », « Show Saison 1 », « Show - S2 » -> titre et saison.
function parseShow(text) {
  const found = text.trim().match(/^(.*?)(?:\s*[-–:,]\s*|\s+)(?:Saison|Season|S)\s*(\d{1,2})$/i);
  return found ? { title: found[1].trim(), season: Number(found[2]) } : { title: text.trim() };
}

// « Épisode 4: Le Roi » -> numéro et nom.
function parseLabel(text) {
  const found = text.trim().match(/^(?:Épisode|Episode|Ép\.?|Ep\.?)\s*(\d{1,3})\s*(?:[:.\-–]\s*(.*))?$/i);
  return found ? { number: Number(found[1]), name: (found[2] || "").trim() } : null;
}

// « 28 décembre 2026 » ou « December 28, 2026 » -> secondes à midi, jamais dans le futur.
function parseDay(text, now) {
  const words = text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").match(/[a-z]+|\d+/g) || [];
  const month = words.map((w) => MONTHS.indexOf(w)).find((i) => i >= 0);
  const year = words.find((w) => w.length === 4 && /^\d+$/.test(w));
  const day = words.find((w) => /^\d{1,2}$/.test(w));
  if (month === undefined || !year || !day) return null;
  return Math.min(new Date(Number(year), month % 12, Number(day), 12).getTime() / 1000, now);
}

if (typeof module !== "undefined") module.exports = { parseShow, parseLabel, parseDay };
