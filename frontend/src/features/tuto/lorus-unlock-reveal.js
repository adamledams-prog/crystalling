import { getActiveAccountId, saveAccountSnapshot } from "../accounts/account-store.js";
import {
  isLorusTutoRevealDone,
  markLorusTutoRevealDone,
  TUTO_STARTER_LORUS_IDS,
} from "./tuto-store.js";
import { readTutoLayout } from "./tuto-layout.js";

let playing = false;

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function waitAnimationEnd(el) {
  if (!el) return wait(480);
  return new Promise((resolve) => {
    const done = () => resolve();
    el.addEventListener("animationend", done, { once: true });
    setTimeout(done, 900);
  });
}

function animateCardUnlock(card, displayName) {
  const lock = card.querySelector(".lorus-card-lock");
  const label = card.querySelector(".lorus-card-name");

  card.classList.add("lorus-card--unlock-flash");
  lock?.classList.add("lorus-card-lock--pop");

  const burst = document.createElement("span");
  burst.className = "lorus-card-unlock-burst";
  burst.setAttribute("aria-hidden", "true");
  card.append(burst);
  requestAnimationFrame(() => burst.classList.add("lorus-card-unlock-burst--on"));

  return waitAnimationEnd(lock).then(() => {
    card.classList.remove("lorus-card--locked", "lorus-card--unlock-flash");
    lock?.remove();
    burst.remove();
    if (label) label.textContent = displayName;
    card.setAttribute("aria-label", `Voir ${displayName}`);
  });
}

/** Pendant l’anim : toute la grille est en cadenas visuel. */
export function shouldForceLorusGridLocked() {
  return !isLorusTutoRevealDone();
}

export function isLorusUnlockRevealPlaying() {
  return playing;
}

/**
 * Enchaîne le déverrouillage visuel Solaris → Louis → Gorgia.
 * @param {{ getCardName: (id: string) => string, onDone?: () => void }} ctx
 */
export async function playLorusUnlockRevealIfNeeded(ctx) {
  if (playing || isLorusTutoRevealDone()) return false;

  const panel = document.getElementById("lorus-panel");
  const grid = document.getElementById("lorus-grid");
  if (!panel || !grid) return false;

  playing = true;
  const layout = readTutoLayout();
  panel.classList.add("lorus-panel--tuto-reveal");
  panel.classList.toggle("lorus-panel--tuto-reveal-touch", layout.touchLike);
  panel.classList.toggle("lorus-panel--tuto-reveal-compact", layout.compactHeight);

  try {
    await wait(layout.touchLike ? 280 : 320);

    for (let i = 0; i < TUTO_STARTER_LORUS_IDS.length; i++) {
      const id = TUTO_STARTER_LORUS_IDS[i];
      const card = grid.querySelector(`[data-lorus-id="${CSS.escape(id)}"]`);
      const name = ctx.getCardName(id) || "???";
      if (card) {
        try {
          card.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        } catch {
          card.scrollIntoView(false);
        }
        await animateCardUnlock(card, name);
      }
      if (i < TUTO_STARTER_LORUS_IDS.length - 1) await wait(layout.touchLike ? 260 : 220);
    }

    markLorusTutoRevealDone();
    const accId = getActiveAccountId();
    if (accId) saveAccountSnapshot(accId);
    ctx.onDone?.();
    return true;
  } finally {
    panel.classList.remove(
      "lorus-panel--tuto-reveal",
      "lorus-panel--tuto-reveal-touch",
      "lorus-panel--tuto-reveal-compact",
    );
    playing = false;
  }
}