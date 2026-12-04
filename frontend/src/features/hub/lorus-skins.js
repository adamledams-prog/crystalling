import { isCreatorMode } from "./creator-mode.js";

export const STORAGE_EQUIPPED_SKINS = "guerre_lorus_equipped_skins";
const SKINS_URL = "./data/skins.json";

/** @type {object[]} */
let skinsCatalog = [];

function readEquippedMap() {
  try {
    const raw = localStorage.getItem(STORAGE_EQUIPPED_SKINS);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writeEquippedMap(map) {
  localStorage.setItem(STORAGE_EQUIPPED_SKINS, JSON.stringify(map));
}

export async function ensureSkinsCatalog({ reload = false } = {}) {
  if (reload) skinsCatalog = [];
  if (skinsCatalog.length && !reload) return skinsCatalog;
  try {
    const res = await fetch(`${SKINS_URL}?t=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) return [];
    const data = await res.json();
    skinsCatalog = Array.isArray(data) ? data : [];
  } catch {
    skinsCatalog = [];
  }
  return skinsCatalog;
}

export function getSkinsCatalog() {
  return skinsCatalog;
}

export function getSkinsForCharacter(characterId) {
  if (!characterId) return [];
  return skinsCatalog.filter((s) => s.characterId === characterId);
}

export function getSkinById(skinId) {
  return skinsCatalog.find((s) => s.id === skinId) || null;
}

export function getEquippedSkinId(characterId) {
  if (!characterId) return "";
  const map = readEquippedMap();
  const id = map[characterId];
  return typeof id === "string" ? id : "";
}

/** @param {string|null|undefined} skinId — vide / null = apparence classique */
export function setEquippedSkin(characterId, skinId) {
  if (!characterId) return;
  const map = readEquippedMap();
  const next = typeof skinId === "string" && skinId ? skinId : "";
  if (next) map[characterId] = next;
  else delete map[characterId];
  writeEquippedMap(map);
  window.dispatchEvent(new CustomEvent("guerre-lorus-skin-change", { detail: { characterId } }));
}

export function resolveLorusDisplaySrc(ch) {
  if (!ch) return "";
  const characterId = ch.id || ch.src;
  const skinId = getEquippedSkinId(characterId);
  if (skinId) {
    const skin = getSkinById(skinId);
    if (skin) return skin.src || skin.pixelSrc || "";
    setEquippedSkin(characterId, null);
  }
  return ch.src || ch.pixelSrc || "";
}

export function getEquippedSkinForCharacter(characterId) {
  const skinId = getEquippedSkinId(characterId);
  return skinId ? getSkinById(skinId) : null;
}

export function skinUsesCutout(skin) {
  return Boolean(skin?.cutout);
}

export function applySkinCutoutClass(img, characterOrId) {
  if (!img) return;
  const id = typeof characterOrId === "string" ? characterOrId : characterOrId?.id || characterOrId?.src;
  const skin = id ? getEquippedSkinForCharacter(id) : null;
  img.classList.toggle("lorus-skin-cutout", skinUsesCutout(skin));
}

export function canChangeLorusSkins() {
  return isCreatorMode();
}