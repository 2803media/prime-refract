// Observe le lecteur et transmet à l'extension ce qu'il faut envoyer.
"use strict";

(() => {
  const read = createReader();
  const session = createSession();
  let shown = null;
  let current = null;
  let remembered = 0;

  const seconds = () => Date.now() / 1000;
  const tell = (message) => chrome.runtime.sendMessage(message).catch(() => null);
  const report = (events) => events.forEach((event) => tell({ type: "event", event }));

  async function follow(now) {
    const key = titleKey(now);
    if (key !== current) {
      current = key;
      remembered = 0;
      const position = await tell({ type: "resume", now });
      // Le titre a pu changer pendant la recherche.
      const video = [...document.querySelectorAll("#dv-web-player video")].find((v) => v.duration > 300);
      if (typeof position === "number" && video && current === key) video.currentTime = position;
    }
    if (seconds() - remembered >= 10) {
      remembered = seconds();
      tell({ type: "seen", now });
    }
  }

  const timer = setInterval(() => {
    // Après un rechargement de l'extension, cette copie n'est plus reliée à rien.
    if (!chrome.runtime?.id) return clearInterval(timer);
    const now = read(document);
    shown = now;
    report(session.update(now, seconds()));
    if (usable(now)) follow(now);
    else if (!now) current = null;
  }, 1000);

  addEventListener("pagehide", () => report(session.leave(seconds())));

  chrome.runtime.onMessage.addListener((message, sender, answer) => {
    if (message === "state") answer(shown);
  });
})();
