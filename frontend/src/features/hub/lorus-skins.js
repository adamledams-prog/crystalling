export const STORAGE_EQUIPPED_SKINS = "guerre_lorus_equipped_skins";
export const STORAGE_UNLOCKED_SKINS = "guerre_unlocked_skins";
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

function readUnlockedSkinIds() {
  try {
    const raw = localStorage.getItem(STORAGE_UNLOCKED_SKINS);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data.filter((id) => typeof id === "string" && id) : [];
  } catch {
    return [];
  }
}

function writeUnlockedSkinIds(ids) {
  const unique = [...new Set(ids.filter((id) => typeof id === "string" && id))];
  localStorage.setItem(STORAGE_UNLOCKED_SKINS, JSON.stringify(unique));
}

/** Skins offrables en code cadeau (catalogue complet sauf flag explicite). */
export function getGiftableSkins() {
  return skinsCatalog.filter((s) => s && s.id && s.giftable !== false);
}

export function isSkinUnlocked(skinId) {
  if (!skinId) return false;
  return readUnlockedSkinIds().includes(skinId);
}

export function unlockSkin(skinId) {
  const skin = getSkinById(skinId);
  if (!skin?.id) return false;
  const ids = readUnlockedSkinIds();
  if (!ids.includes(skin.id)) {
    ids.push(skin.id);
    writeUnlockedSkinIds(ids);
    window.dispatchEvent(
      new CustomEvent("guerre-lorus-skin-change", { detail: { characterId: skin.characterId, skinId: skin.id } }),
    );
  }
  return true;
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
  if (next && !isSkinUnlocked(next)) return;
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
    if (skin && isSkinUnlocked(skin.id)) return skin.src || skin.pixelSrc || "";
    setEquippedSkin(characterId, null);
  }
  return ch.src || ch.pixelSrc || "";
}

export function getEquippedSkinForCharacter(characterId) {
  const skinId = getEquippedSkinId(characterId);
  return skinId && isSkinUnlocked(skinId) ? getSkinById(skinId) : null;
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
  return false;
}

export function resetSkinsProgress() {
  localStorage.removeItem(STORAGE_UNLOCKED_SKINS);
  localStorage.removeItem(STORAGE_EQUIPPED_SKINS);
  window.dispatchEvent(new CustomEvent("guerre-lorus-skin-change"));
}