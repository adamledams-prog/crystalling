import { closeHubAccountInfo } from "./hub-account-info.js";

function setHubMenuOpen(open) {
  const toggle = document.getElementById("btn-hub-menu");
  const panel = document.getElementById("hub-menu-panel");
  const backdrop = document.getElementById("hub-menu-backdrop");
  toggle?.setAttribute("aria-expanded", open ? "true" : "false");
  if (panel) {
    panel.classList.toggle("hidden", !open);
    panel.hidden = !open;
  }
  if (backdrop) {
    backdrop.classList.toggle("hidden", !open);
    backdrop.hidden = !open;
  }
  document.body.classList.toggle("hub-menu-open", open);
}

export function closeHubMenu() {
  setHubMenuOpen(false);
}

export function openHubMenu() {
  setHubMenuOpen(true);
}

export function isHubMenuOpen() {
  const panel = document.getElementById("hub-menu-panel");
  return Boolean(panel && !panel.hidden);
}

export function initHubMenuUi() {
  const toggle = document.getElementById("btn-hub-menu");
  const panel = document.getElementById("hub-menu-panel");
  const backdrop = document.getElementById("hub-menu-backdrop");

  toggle?.addEventListener("click", () => {
    const willOpen = Boolean(panel?.hidden);
    if (willOpen) {
      setHubMenuOpen(true);
    } else {
      closeHubMenu();
    }
  });

  backdrop?.addEventListener("click", () => closeHubMenu());

  toggle?.addEventListener(
    "click",
    () => {
      if (Boolean(panel?.hidden)) closeHubAccountInfo();
    },
    { capture: true },
  );

  panel?.querySelectorAll("button, [data-open-code]").forEach((btn) => {
    btn.addEventListener("click", () => closeHubMenu());
  });
}