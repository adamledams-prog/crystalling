import { STORAGE_STARTER_REVEAL } from "../hub/starter-reveal.js";

export const STORAGE_HUB_TUTO_DONE = "guerre_hub_tuto_done";
export const STORAGE_LORUS_TUTO_REVEAL_DONE = "guerre_lorus_tuto_reveal_done";

/** Solaris, Louis, Gorgia — même ordre que le début de persos.json. */
export const TUTO_STARTER_LORUS_IDS = ["solaris-vaalor", "reginald-roi", "gorgia"];

/** Comptes qui ont déjà vu l’ancienne cinématique de déblocage : ne pas rejouer le tuto hub. */
export function migrateHubTutoFromLegacyReveal() {
  if (localStorage.getItem(STORAGE_HUB_TUTO_DONE) === "1") return;
  if (localStorage.getItem(STORAGE_STARTER_REVEAL) === "1") {
    localStorage.setItem(STORAGE_HUB_TUTO_DONE, "1");
    localStorage.setItem(STORAGE_LORUS_TUTO_REVEAL_DONE, "1");
  }
}

export function isLorusTutoRevealDone() {
  return localStorage.getItem(STORAGE_LORUS_TUTO_REVEAL_DONE) === "1";
}

export function markLorusTutoRevealDone() {
  localStorage.setItem(STORAGE_LORUS_TUTO_REVEAL_DONE, "1");
}

export function resetLorusTutoReveal() {
  localStorage.removeItem(STORAGE_LORUS_TUTO_REVEAL_DONE);
}

export function isHubTutoDone() {
  return localStorage.getItem(STORAGE_HUB_TUTO_DONE) === "1";
}

export function markHubTutoDone() {
  localStorage.setItem(STORAGE_HUB_TUTO_DONE, "1");
}

export function resetHubTuto() {
  localStorage.removeItem(STORAGE_HUB_TUTO_DONE);
  resetLorusTutoReveal();
}