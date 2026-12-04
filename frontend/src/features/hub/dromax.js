import { isCreatorMode } from "./creator-mode.js";

export const STORAGE_DROMAX = "guerre_dromax";
export const DROMAX_UNLOCK_COST = 10_000;
export const CREATOR_DROMAX_GRANT = 2000;

export function getDromax() {
  const raw = localStorage.getItem(STORAGE_DROMAX);
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export function setDromax(amount) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  localStorage.setItem(STORAGE_DROMAX, String(n));
  syncDromaxHud();
  return n;
}

export function addDromax(delta) {
  const d = Math.floor(Number(delta) || 0);
  if (!d) return getDromax();
  return setDromax(getDromax() + d);
}

export function canSpendDromaxUnlock() {
  return getDromax() >= DROMAX_UNLOCK_COST;
}

/** Déduit 10 000 Dromax si le solde suffit. */
export function trySpendDromaxUnlock() {
  const balance = getDromax();
  if (balance < DROMAX_UNLOCK_COST) return false;
  setDromax(balance - DROMAX_UNLOCK_COST);
  return true;
}

export function resetDromaxProgress() {
  localStorage.removeItem(STORAGE_DROMAX);
  syncDromaxHud();
}

export function formatDromaxShort(n = getDromax()) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10_000) return `${Math.floor(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function syncDromaxHud() {
  const amount = getDromax();
  const pct = Math.min(100, (amount / DROMAX_UNLOCK_COST) * 100);
  const fill = document.getElementById("dromax-progress-fill");
  const label = document.getElementById("dromax-progress-label");
  const btnMeta = document.getElementById("btn-dromax-meta");
  if (fill) fill.style.width = `${pct}%`;
  if (label) {
    label.textContent = `${amount.toLocaleString("fr-FR")} / ${DROMAX_UNLOCK_COST.toLocaleString("fr-FR")}`;
  }
  if (btnMeta) btnMeta.textContent = formatDromaxShort(amount);
}

export function initDromaxStorage() {
  if (!localStorage.getItem(STORAGE_DROMAX)) {
    localStorage.setItem(STORAGE_DROMAX, "0");
  }
  syncDromaxHud();
}

export function refreshDromaxUi() {
  syncDromaxHud();
}

export function initCreatorDromaxDebugUi() {
  document.getElementById("btn-creator-dromax")?.addEventListener("click", () => {
    if (!isCreatorMode()) return;
    addDromax(CREATOR_DROMAX_GRANT);
  });
}