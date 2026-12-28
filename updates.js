// Signale une version plus récente publiée sur GitHub. L'extension ne s'installe rien toute seule.
"use strict";

const REPO = "2803media/prime-refract";
const RELEASES = `https://github.com/${REPO}/releases/latest`;

// "v1.10.0" -> [1, 10, 0]
const parts = (version) => String(version).replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);

function isNewer(candidate, current) {
  const a = parts(candidate);
  const b = parts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

// La version de la dernière publication, ou "" si on ne sait pas.
async function latestVersion() {
  try {
    const answer = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`,
      { credentials: "omit", signal: AbortSignal.timeout(10000) });
    return answer.ok ? String((await answer.json()).tag_name || "").replace(/^v/i, "") : "";
  } catch {
    return "";
  }
}

if (typeof module !== "undefined") module.exports = { isNewer, latestVersion, RELEASES };
