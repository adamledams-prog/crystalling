import { getSavedPseudo } from "../profile/profile-store.js";

export const STORAGE_ACCOUNTS = "guerre_accounts";
export const STORAGE_ACTIVE_ACCOUNT = "guerre_active_account_id";
const SNAPSHOT_PREFIX = "guerre_acc_snap_";

/** Données liées à un compte joueur (pas l’installation globale). */
export const ACCOUNT_STORAGE_KEYS = [
  "guerre_pseudo",
  "guerre_name_color",
  "guerre_battle_card",
  "guerre_currency",
  "guerre_tuto_step",
  "guerre_creator_mode",
  "guerre_lorus_chars",
  "guerre_unlocked_lorus",
  "guerre_unlocked_cards",
  "guerre_starter_reveal_done",
  "guerre_hub_tuto_done",
  "guerre_lorus_tuto_reveal_done",
  "guerre_shop_card_keys",
  "guerre_shop_lorus_keys",
  "guerre_star_points",
  "guerre_platine_claimed",
  "guerre_friend_code",
  "guerre_friends",
  "guerre_trophies",
  "guerre_dromax",
  "guerre_rewards_claimed",
  "guerre_hub_roster",
  "guerre_lorus_levels",
  "guerre_lorus_equipped_skins",
  "guerre_unlocked_skins",
  "guerre_gifts_redeemed",
];

export const STORAGE_GIFTS_REDEEMED = "guerre_gifts_redeemed";

function newAccountId() {
  return `acc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readAccountsMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_ACCOUNTS);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeAccountsMeta(list) {
  localStorage.setItem(STORAGE_ACCOUNTS, JSON.stringify(list));
}

function snapshotKey(id) {
  return `${SNAPSHOT_PREFIX}${id}`;
}

export function getActiveAccountId() {
  return localStorage.getItem(STORAGE_ACTIVE_ACCOUNT) || "";
}

export function setActiveAccountId(id) {
  if (id) localStorage.setItem(STORAGE_ACTIVE_ACCOUNT, id);
  else localStorage.removeItem(STORAGE_ACTIVE_ACCOUNT);
}

export function listAccountMeta() {
  return readAccountsMeta();
}

export function getActiveAccountMeta() {
  const id = getActiveAccountId();
  if (!id) return null;
  return readAccountsMeta().find((a) => a.id === id) ?? null;
}

export function getGiftsRedeemedCount() {
  const n = Number(localStorage.getItem(STORAGE_GIFTS_REDEEMED) || "0");
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export function incrementGiftsRedeemedCount() {
  localStorage.setItem(STORAGE_GIFTS_REDEEMED, String(getGiftsRedeemedCount() + 1));
}

function upsertAccountMeta(id, patch) {
  const list = readAccountsMeta();
  const i = list.findIndex((a) => a.id === id);
  const base = i >= 0 ? list[i] : { id, pseudo: "", createdAt: Date.now() };
  const next = { ...base, ...patch, id };
  if (i >= 0) list[i] = next;
  else list.push(next);
  writeAccountsMeta(list);
  return next;
}

export function syncActiveAccountPseudo() {
  const id = getActiveAccountId();
  if (!id) return;
  const pseudo = getSavedPseudo();
  upsertAccountMeta(id, { pseudo: pseudo || "" });
}

export function collectAccountSnapshot() {
  const data = {};
  for (const key of ACCOUNT_STORAGE_KEYS) {
    const v = localStorage.getItem(key);
    if (v !== null) data[key] = v;
  }
  return data;
}

export function saveAccountSnapshot(accountId) {
  if (!accountId) return;
  const data = collectAccountSnapshot();
  localStorage.setItem(snapshotKey(accountId), JSON.stringify(data));
  upsertAccountMeta(accountId, { pseudo: getSavedPseudo() || "" });
}

function loadAccountSnapshot(accountId) {
  for (const key of ACCOUNT_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
  try {
    const raw = localStorage.getItem(snapshotKey(accountId));
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data && typeof data === "object") {
      for (const [key, value] of Object.entries(data)) {
        if (ACCOUNT_STORAGE_KEYS.includes(key) && typeof value === "string") {
          localStorage.setItem(key, value);
        }
      }
    }
  } catch {
    /* ignore */
  }
}

export function clearAccountDataForNew() {
  for (const key of ACCOUNT_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
  localStorage.setItem("guerre_tuto_step", "0");
}

/** Premier lancement : rattache la sauvegarde actuelle à un compte. */
export function ensureAccountsMigrated() {
  if (getActiveAccountId()) {
    syncActiveAccountPseudo();
    return;
  }
  const id = newAccountId();
  const pseudo = getSavedPseudo();
  upsertAccountMeta(id, { pseudo: pseudo || "", createdAt: Date.now() });
  saveAccountSnapshot(id);
  setActiveAccountId(id);
}

export function switchAccount(accountId) {
  const current = getActiveAccountId();
  if (!accountId || accountId === current) return false;
  const exists = readAccountsMeta().some((a) => a.id === accountId);
  if (!exists) return false;
  if (current) saveAccountSnapshot(current);
  setActiveAccountId(accountId);
  loadAccountSnapshot(accountId);
  syncActiveAccountPseudo();
  return true;
}

export function createAdditionalAccount() {
  const current = getActiveAccountId();
  if (current) saveAccountSnapshot(current);

  const id = newAccountId();
  upsertAccountMeta(id, { pseudo: "", createdAt: Date.now() });
  localStorage.setItem(snapshotKey(id), JSON.stringify({ guerre_tuto_step: "0" }));
  setActiveAccountId(id);
  clearAccountDataForNew();
  return id;
}

export function getAccountDisplayName(meta) {
  if (meta?.pseudo?.trim()) return meta.pseudo.trim();
  return "Nouveau compte";
}