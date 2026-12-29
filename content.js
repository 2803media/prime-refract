// Observe le lecteur et transmet à l'extension ce qu'il faut envoyer.
"use strict";

(() => {
  const read = createReader();
  const session = createSession();
  let shown = null;
  let unread = 0;  // secondes de lecture sans connaître le titre

  const mainVideo = () => [...document.querySelectorAll("#dv-web-player video")].find((v) => v.duration > 300);

  // Le titre n'est dans la page que si les commandes sont affichées : un faux
  // mouvement de souris les fait apparaître un instant.
  function showControls() {
    const video = mainVideo();
    if (!video) return;
    const box = video.getBoundingClientRect();
    for (let step = 0; step < 3; step++) {
      setTimeout(() => {
        const x = box.left + box.width * (0.45 + 0.03 * step);
        const y = box.top + box.height * (0.45 + 0.03 * step);
        (document.elementFromPoint(x, y) || video).dispatchEvent(new MouseEvent("mousemove",
          { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, movementX: 12, movementY: 12 }));
      }, step * 120);
    }
  }

  const seconds = () => Date.now() / 1000;
  // Après un rechargement de l'extension, l'appel échoue tout de suite, avant toute promesse.
  const tell = async (message) => {
    try {
      return await chrome.runtime.sendMessage(message);
    } catch {
      return null;
    }
  };
  const report = (events) => events.forEach((event) => tell({ type: "event", event }));

  const timer = setInterval(() => {
    // Après un rechargement de l'extension, cette copie n'est plus reliée à rien.
    if (!chrome.runtime?.id) return clearInterval(timer);
    const now = read(document);
    shown = now;
    report(session.update(now, seconds()));
    // Trois essais au plus par vidéo, pour ne pas faire clignoter l'écran sans fin.
    unread = now && !now.title && !now.paused ? unread + 1 : now && !now.title ? unread : 0;
    if (unread === 3 || unread === 15 || unread === 45) showControls();
  }, 1000);

  addEventListener("pagehide", () => report(session.leave(seconds())));

  chrome.runtime.onMessage.addListener((message, sender, answer) => {
    if (message === "state") answer(shown);
  });
})();
