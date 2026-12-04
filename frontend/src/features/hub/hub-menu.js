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
  panelQuery()?.querySelectorAll(".hub-menu-reveal--play").forEach((el) => {
    el.classList.remove("hub-menu-reveal--play");
  });
  setHubMenuOpen(false);
}

function panelQuery() {
  return document.getElementById("hub-menu-panel");
}

function isMenuItemVisible(el) {
  return !el.hidden && !el.classList.contains("hidden");
}

function playMenuEnterAnimation() {
  const panel = panelQuery();
  if (!panel) return;
  const items = [...panel.querySelectorAll(".hub-menu-reveal")].filter(isMenuItemVisible);
  const step = items.length > 1 ? 0.22 / (items.length - 1) : 0;
  items.forEach((el, i) => {
    el.style.setProperty("--menu-stagger", `${i * step}s`);
    el.classList.remove("hub-menu-reveal--play");
    void el.offsetWidth;
    el.classList.add("hub-menu-reveal--play");
  });
}

export function initHubMenuUi() {
  const toggle = document.getElementById("btn-hub-menu");
  const panel = panelQuery();
  const backdrop = document.getElementById("hub-menu-backdrop");

  panel
    ?.querySelectorAll(".hub-menu-panel__title, .hub-keys--menu, .hub-menu-item")
    .forEach((el) => el.classList.add("hub-menu-reveal"));

  toggle?.addEventListener("click", () => {
    const willOpen = Boolean(panel?.hidden);
    if (willOpen) {
      setHubMenuOpen(true);
      requestAnimationFrame(() => playMenuEnterAnimation());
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