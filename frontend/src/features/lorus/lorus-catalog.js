const PERSOS_CATALOG = "./images/persos/persos.json";
const STORAGE_LORUS = "guerre_lorus_chars";

let catalogPersos = [];

function getExtraLorusCharacters() {
  try {
    const raw = localStorage.getItem(STORAGE_LORUS);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function loadPersosCatalog() {
  if (catalogPersos.length) return catalogPersos;
  try {
    const res = await fetch(`${PERSOS_CATALOG}?t=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) return catalogPersos;
    const data = await res.json();
    catalogPersos = Array.isArray(data) ? data : [];
  } catch {
    catalogPersos = [];
  }
  return catalogPersos;
}

export function getCatalogPersos() {
  return catalogPersos;
}

export function mergeLorusCharacters() {
  const byKey = new Map();
  for (const ch of catalogPersos) {
    byKey.set(ch.id || ch.src, ch);
  }
  for (const ch of getExtraLorusCharacters()) {
    byKey.set(ch.id || ch.src, ch);
  }
  return [...byKey.values()];
}