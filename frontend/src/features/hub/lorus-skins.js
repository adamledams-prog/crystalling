import { getCatalogPersos } from "../lorus/lorus-catalog.js";
import { getActiveAccountId, saveAccountSnapshot } from "../accounts/account-store.js";

export const STORAGE_EQUIPPED_SKINS = "guerre_lorus_equipped_skins";
export const STORAGE_UNLOCKED_SKINS = "guerre_unlocked_skins";
const SKINS_URL = "./data/skins.json";

/** Anciens ids de skins (typos / renommages). */
const SKIN_ID_ALIASES = {
  "gorgia-oracle-astral": "gorgia-oracle-astrale",
};

/** @type {object[]} */
let skinsCatalog = [];

function persistSkinStorageToAccount() {
  const accountId = getActiveAccountId();
  if (accountId) saveAccountSnapshot(accountId);
}

export function normalizeSkinId(skinId) {
  if (!skinId || typeof skinId !== "string") return "";
  return SKIN_ID_ALIASES[skinId] || skinId;
}

/** Id stable pour persos.json (évite src vs id dans le stockage). */
export function canonicalCharacterId(characterOrId) {
  const raw =
    typeof characterOrId === "string"
      ? characterOrId
      : characterOrId?.id || characterOrId?.src || "";
  if (!raw) return "";
  for (const p of getCatalogPersos()) {
    const pid = p.id || p.src;
    if (pid === raw || p.id === raw || p.src === raw) return p.id || pid;
  }
  return raw;
}

function readEquippedMap() {
  try {
    const raw = localStorage.getItem(STORAGE_EQUIPPED_SKINS);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function normalizeEquippedMap(map) {
  const out = {};
  for (const [key, skinId] of Object.entries(map)) {
    if (typeof skinId !== "string" || !skinId) continue;
    const cid = canonicalCharacterId(key);
    if (!cid) continue;
    out[cid] = normalizeSkinId(skinId);
  }
  return out;
}

function writeEquippedMap(map) {
  const normalized = normalizeEquippedMap(map);
  localStorage.setItem(STORAGE_EQUIPPED_SKINS, JSON.stringify(normalized));
  persistSkinStorageToAccount();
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
  const cid = canonicalCharacterId(characterId);
  if (!cid) return [];
  return skinsCatalog.filter((s) => canonicalCharacterId(s.characterId) === cid);
}

export function getSkinById(skinId) {
  const norm = normalizeSkinId(skinId);
  return skinsCatalog.find((s) => s.id === norm || s.id === skinId) || null;
}

function readUnlockedSkinIds() {
  try {
    const raw = localStorage.getItem(STORAGE_UNLOCKED_SKINS);
    const data = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(data) ? data.filter((id) => typeof id === "string" && id) : [];
    return [...new Set(list.map((id) => normalizeSkinId(id)))];
  } catch {
    return [];
  }
}

function writeUnlockedSkinIds(ids) {
  const unique = [...new Set(ids.filter((id) => typeof id === "string" && id).map((id) => normalizeSkinId(id)))];
  localStorage.setItem(STORAGE_UNLOCKED_SKINS, JSON.stringify(unique));
  persistSkinStorageToAccount();
}

/** Fusionne les ids legacy et réécrit le stockage si besoin. */
export function migrateSkinStorage() {
  const unlocked = readUnlockedSkinIds();
  writeUnlockedSkinIds(unlocked);
  writeEquippedMap(readEquippedMap());
}

/** Skins offrables en code cadeau (catalogue complet sauf flag explicite). */
export function getGiftableSkins() {
  return skinsCatalog.filter((s) => s && s.id && s.giftable !== false);
}

export function isSkinUnlocked(skinId) {
  if (!skinId) return false;
  return readUnlockedSkinIds().includes(normalizeSkinId(skinId));
}

export function unlockSkin(skinId) {
  if (!skinId || typeof skinId !== "string") return false;
  const norm = normalizeSkinId(skinId);
  const skin = getSkinById(norm);
  const ids = readUnlockedSkinIds();
  if (!ids.includes(norm)) {
    ids.push(norm);
    writeUnlockedSkinIds(ids);
    const characterId = skin?.characterId ? canonicalCharacterId(skin.characterId) : undefined;
    window.dispatchEvent(
      new CustomEvent("guerre-lorus-skin-change", {
        detail: { characterId, skinId: norm },
      }),
    );
  }
  return true;
}

export function getEquippedSkinId(characterId) {
  const cid = canonicalCharacterId(characterId);
  if (!cid) return "";
  const map = normalizeEquippedMap(readEquippedMap());
  const direct = map[cid];
  if (typeof direct === "string") return direct;
  for (const [key, val] of Object.entries(map)) {
    if (canonicalCharacterId(key) === cid && typeof val === "string") return val;
  }
  return "";
}

/** Même logique partout (fiche Lorus, magasin, panneau skins, hub). */
export function isEquippedSkin(characterId, skinId) {
  const equipped = getEquippedSkinId(characterId);
  const next = typeof skinId === "string" && skinId ? normalizeSkinId(skinId) : "";
  return equipped === next;
}

/** @param {string|null|undefined} skinId — vide / null = apparence classique */
export function setEquippedSkin(characterId, skinId) {
  const cid = canonicalCharacterId(characterId);
  if (!cid) return false;
  const map = normalizeEquippedMap(readEquippedMap());
  const next = typeof skinId === "string" && skinId ? normalizeSkinId(skinId) : "";
  if (next && !isSkinUnlocked(next)) return false;
  if (next) map[cid] = next;
  else delete map[cid];
  for (const key of Object.keys(map)) {
    if (key !== cid && canonicalCharacterId(key) === cid) delete map[key];
  }
  writeEquippedMap(map);
  window.dispatchEvent(new CustomEvent("guerre-lorus-skin-change", { detail: { characterId: cid } }));
  return true;
}

export function resolveLorusDisplaySrc(ch) {
  if (!ch) return "";
  const characterId = canonicalCharacterId(ch);
  const skinId = getEquippedSkinId(characterId);
  if (skinId && isSkinUnlocked(skinId)) {
    const skin = getSkinById(skinId);
    const display = skin?.src || skin?.pixelSrc || "";
    if (display) return display;
  }
  return ch.src || ch.pixelSrc || "";
}

/** Skins débloqués pour un personnage (catalogue chargé). */
export function getUnlockedSkinsForCharacter(characterId) {
  const cid = canonicalCharacterId(characterId);
  if (!cid) return [];
  const list = getSkinsForCharacter(cid).filter((s) => isSkinUnlocked(s.id));
  const seen = new Set(list.map((s) => s.id));
  for (const id of readUnlockedSkinIds()) {
    if (seen.has(id)) continue;
    const skin = getSkinById(id);
    if (skin && canonicalCharacterId(skin.characterId) === cid && isSkinUnlocked(id)) {
      list.push(skin);
      seen.add(id);
    }
  }
  return list;
}

export function getEquippedSkinForCharacter(characterId) {
  const skinId = getEquippedSkinId(characterId);
  return skinId && isSkinUnlocked(skinId) ? getSkinById(skinId) : null;
}

/** Retire les équipements invalides (une fois au chargement). */
export function sanitizeEquippedSkins() {
  const map = normalizeEquippedMap(readEquippedMap());
  let dirty = false;
  for (const [cid, skinId] of Object.entries(map)) {
    if (!skinId || !isSkinUnlocked(skinId)) {
      delete map[cid];
      dirty = true;
    }
  }
  if (dirty) writeEquippedMap(map);
}

export function skinUsesCutout(skin) {
  return Boolean(skin?.cutout);
}

const HUB_SKIN_ANIM_PREFIX = "lorus-skin-hub--";

function clearHubSkinAnimClasses(el) {
  [...el.classList].forEach((cls) => {
    if (cls.startsWith(HUB_SKIN_ANIM_PREFIX)) el.classList.remove(cls);
  });
}

/** Applique cutout, accent et (option hub) petite anim idle sur une image de personnage. */
export function applySkinPresentation(img, characterOrId, { hub = false } = {}) {
  if (!img) return;
  const id = canonicalCharacterId(characterOrId);
  const skin = id ? getEquippedSkinForCharacter(id) : null;
  img.classList.toggle("lorus-skin-cutout", skinUsesCutout(skin));
  if (skin?.accent) img.dataset.skinAccent = skin.accent;
  else delete img.dataset.skinAccent;
  clearHubSkinAnimClasses(img);
  if (hub && skin?.animation) img.classList.add(`${HUB_SKIN_ANIM_PREFIX}${skin.animation}`);
}

/** Cutout + accent pour vignettes (magasin, cadeaux, choix de skin). */
export function applySkinAccentToElement(el, skin) {
  if (!el) return;
  el.classList.toggle("lorus-skin-cutout", skinUsesCutout(skin));
  if (skin?.accent) el.dataset.skinAccent = skin.accent;
  else delete el.dataset.skinAccent;
  if (skin?.animation) el.dataset.skinAnim = skin.animation;
  else delete el.dataset.skinAnim;
}

export function applySkinCutoutClass(img, characterOrId) {
  applySkinPresentation(img, characterOrId);
}

export function canChangeLorusSkins() {
  return false;
}

export function resetSkinsProgress() {
  localStorage.removeItem(STORAGE_UNLOCKED_SKINS);
  localStorage.removeItem(STORAGE_EQUIPPED_SKINS);
  window.dispatchEvent(new CustomEvent("guerre-lorus-skin-change"));
}