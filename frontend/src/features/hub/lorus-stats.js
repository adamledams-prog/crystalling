import { getLorusLevel } from "./lorus-levels.js";

/** Bonus cumulés par rapport aux stats de niveau 1. */
export const LEVEL_BONUS_FROM_L1 = {
  1: { pv: 0, degat: 0 },
  2: { pv: 40, degat: 20 },
  3: { pv: 100, degat: 50 },
  4: { pv: 150, degat: 80 },
};

export const LORUS_PORTEE_FR = {
  court: "Courte",
  moyen: "Moyenne",
  long: "Longue",
};

export function formatPortee(perso) {
  const key = perso?.portee;
  return LORUS_PORTEE_FR[key] ?? "—";
}

const DEFAULT_BY_CLASSE = {
  attaquant: { pv: 480, degat: 52, ultra: 190 },
  defenseur: { pv: 560, degat: 42, ultra: 165 },
};

function defaultsFor(perso) {
  const key = perso?.classe === "defenseur" ? "defenseur" : "attaquant";
  const d = DEFAULT_BY_CLASSE[key];
  const rarity = perso?.rarity;
  let pv = d.pv;
  let degat = d.degat;
  let ultra = d.ultra;
  if (rarity === "platine" || rarity === "platinelorus") {
    pv += 40;
    degat += 4;
    ultra += 25;
  } else if (rarity === "megalorus") {
    pv += 30;
    degat += 8;
    ultra += 50;
  }
  return { pv, degat, ultra };
}

export function getPersoBaseStats(perso) {
  const fallback = defaultsFor(perso);
  const pv = Number(perso?.pv);
  const degat = Number(perso?.degat);
  const ultra = Number(perso?.ultra);
  return {
    pv: Number.isFinite(pv) && pv > 0 ? Math.floor(pv) : fallback.pv,
    degat: Number.isFinite(degat) && degat > 0 ? Math.floor(degat) : fallback.degat,
    ultra: Number.isFinite(ultra) && ultra > 0 ? Math.floor(ultra) : fallback.ultra,
  };
}

export function formatStatDisplay(perso, stats) {
  const degatText = perso?.degatLabel || String(stats.degat);
  const ultraText = perso?.ultraLabel || String(stats.ultra);
  return { pv: String(stats.pv), degat: degatText, ultra: ultraText };
}

export function getPersoStatsAtLevel(perso, level) {
  const lv = Math.max(1, Math.min(4, Math.floor(level) || 1));
  const base = getPersoBaseStats(perso);
  const bonus = LEVEL_BONUS_FROM_L1[lv] ?? LEVEL_BONUS_FROM_L1[1];
  const scaleDegat = perso?.scaleDegatWithLevel !== false;
  return {
    level: lv,
    pv: base.pv + bonus.pv,
    degat: scaleDegat ? base.degat + bonus.degat : base.degat,
    ultra: base.ultra,
  };
}

export function getPersoStats(perso) {
  const id = perso?.id || perso?.src;
  return getPersoStatsAtLevel(perso, getLorusLevel(id));
}