import {
  canSpendDromaxUnlock,
  DROMAX_UNLOCK_COST,
  getDromax,
  refreshDromaxUi,
  trySpendDromaxUnlock,
} from "./dromax.js";
import { getCatalogPersos, mergeLorusCharacters } from "../lorus/lorus-catalog.js";
import { isLorusUnlocked, unlockLorus } from "./unlocks.js";
import { refreshProfileUnlocks } from "../profile/profile.js";
import {
  canUnlockFromChestOrDromax,
  getLorusRarity,
  lorusRarityLabel,
} from "./lorus-rarity.js";
import { closeDromaxPickScene, burstDromaxPickSparks, openDromaxPickScene } from "./dromax-pick-scene.js";
import { isLorusKeyRevealPlaying, playLorusKeyReveal } from "./lorus-key-reveal.js";
import { lorusReducedMotion } from "./lorus-neon-sparks.js";

let panelOpen = false;
let onLorusRefresh = () => {};
let unlockBusy = false;
/** @type {{ ch: object, catalogIndex: number } | null} */
let pendingPick = null;

function el(id) {
  return document.getElementById(id);
}

function waitMs(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function syncPickModeUi(canPick) {
  const panel = el("dromax-panel");
  const hero = el("dromax-pick-hero");
  const sheet = panel?.querySelector(".dromax-sheet");
  const progress = el("dromax-progress-fill")?.closest(".dromax-progress");

  panel?.classList.toggle("dromax-panel--pick-ready", canPick);
  sheet?.classList.toggle("dromax-sheet--pick-ready", canPick);
  progress?.classList.toggle("dromax-progress--complete", canPick);

  if (hero) {
    hero.classList.toggle("hidden", !canPick);
    hero.hidden = !canPick;
    if (canPick) {
      hero.classList.remove("dromax-pick-hero--in");
      requestAnimationFrame(() => hero.classList.add("dromax-pick-hero--in"));
    } else {
      hero.classList.remove("dromax-pick-hero--in");
    }
  }

  if (canPick) openDromaxPickScene();
  else closeDromaxPickScene();
}

async function playPickIntro() {
  if (!canSpendDromaxUnlock() || lorusReducedMotion()) return;
  burstDromaxPickSparks(36);
  const track = el("dromax-roster");
  track?.classList.add("dromax-roster--intro");
  await waitMs(720);
  track?.classList.remove("dromax-roster--intro");

  const firstPickable = track?.querySelector(".dromax-roster-card--pickable");
  firstPickable?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
}

function hideConfirm() {
  const box = el("dromax-confirm");
  if (!box) return;
  box.classList.add("hidden");
  box.hidden = true;
  box.classList.remove("dromax-confirm--open");
  pendingPick = null;
  el("dromax-roster")?.classList.remove("dromax-roster--focus-pick");
  el("dromax-roster")
    ?.querySelectorAll(".dromax-roster-card--selected")
    .forEach((node) => node.classList.remove("dromax-roster-card--selected"));
}

function showConfirm(ch) {
  const name = ch.name || "ce personnage";
  const text = el("dromax-confirm-text");
  if (text) text.textContent = `Dépenser 10 000 Dromax pour débloquer ${name} ?`;
  const box = el("dromax-confirm");
  if (!box) return;
  box.classList.remove("hidden");
  box.hidden = false;
  requestAnimationFrame(() => box.classList.add("dromax-confirm--open"));
}

function setPanelOpen(open) {
  panelOpen = open;
  const panel = el("dromax-panel");
  if (!panel) return;
  panel.classList.toggle("hidden", !open);
  panel.hidden = !open;
  if (open) {
    hideConfirm();
    refreshDromaxUi();
    const canPick = canSpendDromaxUnlock();
    syncPickModeUi(canPick);
    renderDromaxRoster();
    el("dromax-backdrop")?.focus();
    if (canPick) void playPickIntro();
  } else {
    hideConfirm();
    syncPickModeUi(false);
    panel.classList.remove("dromax-panel--pick-ready");
  }
}

export function openDromaxPanel() {
  setPanelOpen(true);
}

export function closeDromaxPanel() {
  if (unlockBusy) return;
  setPanelOpen(false);
}

function showToast(message) {
  const toast = el("dromax-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("hidden");
  toast.hidden = false;
  window.clearTimeout(showToast._t);
  showToast._t = window.setTimeout(() => {
    toast.classList.add("hidden");
    toast.hidden = true;
  }, 2600);
}

function markCardSelected(button) {
  const track = el("dromax-roster");
  track?.classList.add("dromax-roster--focus-pick");
  track?.querySelectorAll(".dromax-roster-card--selected").forEach((node) => {
    node.classList.remove("dromax-roster-card--selected");
  });
  button?.classList.add("dromax-roster-card--selected");
  burstDromaxPickSparks(28);
}

async function beginPick(ch, catalogIndex, button) {
  if (unlockBusy || isLorusKeyRevealPlaying()) return;
  const id = ch.id || ch.src;
  if (!id) return;
  if (isLorusUnlocked(id, catalogIndex)) {
    showToast("Tu as déjà ce personnage.");
    return;
  }
  if (!canSpendDromaxUnlock()) {
    const missing = DROMAX_UNLOCK_COST - getDromax();
    showToast(`Encore ${missing.toLocaleString("fr-FR")} Dromax pour débloquer un perso.`);
    return;
  }
  markCardSelected(button);
  pendingPick = { ch, catalogIndex };
  await waitMs(lorusReducedMotion() ? 80 : 320);
  showConfirm(ch);
}

async function finalizeUnlock() {
  if (!pendingPick || unlockBusy) return;
  const { ch, catalogIndex } = pendingPick;
  const id = ch.id || ch.src;
  const name = ch.name || "Personnage";
  if (!id || isLorusUnlocked(id, catalogIndex)) {
    hideConfirm();
    return;
  }
  if (!canSpendDromaxUnlock()) {
    showToast("Pas assez de Dromax.");
    hideConfirm();
    return;
  }

  unlockBusy = true;
  hideConfirm();
  closeDromaxPanel();

  if (!trySpendDromaxUnlock()) {
    unlockBusy = false;
    showToast("Pas assez de Dromax.");
    return;
  }

  try {
    await playLorusKeyReveal({
      name: ch.name,
      src: ch.src,
      pixelSrc: ch.pixelSrc,
      classe: ch.classe,
    });
  } catch {
    /* ignore reveal errors */
  }

  unlockLorus(id);
  refreshProfileUnlocks();
  onLorusRefresh();
  refreshDromaxUi();
  unlockBusy = false;
}

export function renderDromaxRoster() {
  const track = el("dromax-roster");
  const hint = el("dromax-unlock-hint");
  if (!track) return;

  track.replaceChildren();
  const chars = mergeLorusCharacters();
  const catalog = getCatalogPersos();
  const canPick = canSpendDromaxUnlock();

  if (panelOpen) syncPickModeUi(canPick);

  if (hint) {
    hint.textContent = canPick
      ? "Touche un personnage verrouillé — l’animation se lance après ton choix."
      : `Atteins 10 000 Dromax pour choisir un personnage (${getDromax().toLocaleString("fr-FR")} / 10 000).`;
    hint.classList.toggle("dromax-unlock-hint--ready", canPick);
    hint.classList.toggle("dromax-unlock-hint--pulse", canPick);
  }

  const lockedChars = chars.filter((ch) => {
    const lorusId = ch.id || ch.src;
    const catalogIndex = catalog.findIndex((p) => (p.id || p.src) === lorusId);
    const perso = catalogIndex >= 0 ? catalog[catalogIndex] : ch;
    return (
      canUnlockFromChestOrDromax(perso) && !isLorusUnlocked(lorusId, catalogIndex)
    );
  });

  if (hint && canPick && lockedChars.length === 0) {
    hint.textContent = "Tu as déjà tous les personnages du catalogue.";
    hint.classList.remove("dromax-unlock-hint--ready", "dromax-unlock-hint--pulse");
  }

  if (!lockedChars.length) {
    const empty = document.createElement("p");
    empty.className = "dromax-roster-empty";
    empty.textContent = canPick
      ? "Aucun Lorus à débloquer — collection complète."
      : "Les personnages encore à débloquer apparaîtront ici.";
    track.append(empty);
    return;
  }

  let pickIndex = 0;
  for (const ch of lockedChars) {
    const lorusId = ch.id || ch.src;
    const catalogIndex = catalog.findIndex((p) => (p.id || p.src) === lorusId);
    const name = ch.name || "Personnage";

    const item = document.createElement("button");
    item.type = "button";
    item.className = "dromax-roster-card";
    if (canPick) {
      item.classList.add("dromax-roster-card--pickable");
      item.style.setProperty("--dromax-stagger", String(pickIndex));
      pickIndex += 1;
    } else item.classList.add("dromax-roster-card--locked");

    const img = document.createElement("img");
    img.src = ch.pixelSrc || ch.src || "";
    img.alt = "";
    img.width = 88;
    img.height = 88;
    img.draggable = false;
    if (ch.pixelSrc) img.classList.add("dromax-roster-card__img--pixel");

    const label = document.createElement("span");
    label.className = "dromax-roster-card__name";
    label.textContent = canPick ? name : "???";

    item.append(img, label);

    const rarity = ch.rarity || (catalogIndex >= 0 ? catalog[catalogIndex]?.rarity : null);
    const resolved = getLorusRarity({ rarity });
    if (resolved) {
      const badge = document.createElement("span");
      badge.className = "dromax-roster-card__rarity";
      badge.dataset.lorusRarity = resolved;
      badge.textContent = lorusRarityLabel({ rarity: resolved });
      item.appendChild(badge);
    }

    const lock = document.createElement("span");
    lock.className = "dromax-roster-card__lock";
    lock.setAttribute("aria-hidden", "true");
    lock.textContent = canPick ? "✦" : "🔒";
    item.appendChild(lock);

    item.setAttribute(
      "aria-label",
      canPick ? `Débloquer ${name} pour 10 000 Dromax` : `${name} — verrouillé`,
    );

    item.addEventListener("click", () => {
      if (!canPick) return;
      void beginPick(ch, catalogIndex, item);
    });

    track.appendChild(item);
  }
}

export function initDromaxPanelUi({ onLorusRefresh: onRefresh } = {}) {
  onLorusRefresh = typeof onRefresh === "function" ? onRefresh : () => {};

  el("btn-dromax")?.addEventListener("click", () => openDromaxPanel());
  el("dromax-close")?.addEventListener("click", () => closeDromaxPanel());
  el("dromax-backdrop")?.addEventListener("click", () => closeDromaxPanel());

  el("dromax-confirm-yes")?.addEventListener("click", () => void finalizeUnlock());
  el("dromax-confirm-no")?.addEventListener("click", () => hideConfirm());

  window.addEventListener("keydown", (e) => {
    if (!panelOpen || e.key !== "Escape") return;
    if (!el("dromax-confirm")?.hidden) {
      hideConfirm();
      return;
    }
    closeDromaxPanel();
  });
}