export const STORAGE_LORUS_LEVELS = "guerre_lorus_levels";
export const LORUS_MAX_LEVEL = 4;

/** Coût pour passer du niveau N à N+1 (×1,2 — 1→2 : 30, 2→3 : 60, 3→4 : 86). */
export const LORUS_UPGRADE_COST = {
  1: 30,
  2: 60,
  3: 86,
};

function readMap() {
  try {
    const raw = localStorage.getItem(STORAGE_LORUS_LEVELS);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function writeMap(map) {
  try {
    localStorage.setItem(STORAGE_LORUS_LEVELS, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function getLorusLevel(lorusId) {
  if (!lorusId) return 1;
  const map = readMap();
  const n = Number(map[lorusId]);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(LORUS_MAX_LEVEL, Math.floor(n));
}

export function getLorusUpgradeCost(level) {
  const lv = Math.max(1, Math.min(LORUS_MAX_LEVEL, Math.floor(level) || 1));
  if (lv >= LORUS_MAX_LEVEL) return null;
  return LORUS_UPGRADE_COST[lv] ?? null;
}

export function setLorusLevel(lorusId, level) {
  if (!lorusId) return 1;
  const lv = Math.max(1, Math.min(LORUS_MAX_LEVEL, Math.floor(level) || 1));
  const map = readMap();
  map[lorusId] = lv;
  writeMap(map);
  return lv;
}

/** Monte d’un niveau si possible ; ne débite pas les pièces. */
export function bumpLorusLevel(lorusId) {
  const cur = getLorusLevel(lorusId);
  if (cur >= LORUS_MAX_LEVEL) return cur;
  return setLorusLevel(lorusId, cur + 1);
}