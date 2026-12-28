"use strict";

// Demande à l'onglet affiché ce que son lecteur montre.
(async () => {
  const state = document.getElementById("state");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    state.textContent = await chrome.tabs.sendMessage(tab.id, "state");
  } catch {
    state.textContent = "Ouvrez Prime Video dans cet onglet. S'il est déjà ouvert, rechargez la page.";
  }
})();
