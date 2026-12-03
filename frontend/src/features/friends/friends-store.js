import {
  fetchFriendProfile,
  isLobbyApiBackedOff,
  sendFriendRequest,
} from "../play/play-lobby-api.js";
import { getSavedPseudo } from "../profile/profile-store.js";

const STORAGE_FRIEND_CODE = "guerre_friend_code";
const STORAGE_FRIENDS = "guerre_friends";
const MAX_FRIENDS = 48;

function normalizeCode(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length !== 4) return null;
  return digits;
}

function randomCode() {
  return String(Math.floor(Math.random() * 10_000)).padStart(4, "0");
}

export function getFriendCode() {
  let code = localStorage.getItem(STORAGE_FRIEND_CODE);
  if (code && /^\d{4}$/.test(code)) return code;
  code = randomCode();
  localStorage.setItem(STORAGE_FRIEND_CODE, code);
  return code;
}

export function formatFriendCode(code) {
  const n = normalizeCode(code);
  return n ?? "0000";
}

function readFriends() {
  try {
    const raw = localStorage.getItem(STORAGE_FRIENDS);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list.filter((f) => f && typeof f.code === "string" && /^\d{4}$/.test(f.code));
  } catch {
    return [];
  }
}

function saveFriends(list) {
  localStorage.setItem(STORAGE_FRIENDS, JSON.stringify(list));
}

export function getFriends() {
  return readFriends();
}

export function removeFriend(code) {
  const target = normalizeCode(code);
  if (!target) return false;
  const next = readFriends().filter((f) => f.code !== target);
  if (next.length === readFriends().length) return false;
  saveFriends(next);
  return true;
}

export function addFriendFromProfile(profile) {
  const code = normalizeCode(profile?.code);
  if (!code) return { ok: false, error: "Code invalide." };

  const own = getFriendCode();
  if (code === own) return { ok: false, error: "C’est ton propre code." };

  const friends = readFriends();
  if (friends.some((f) => f.code === code)) return { ok: false, error: "already_friend" };
  if (friends.length >= MAX_FRIENDS) {
    return { ok: false, error: "Liste pleine — retire un ami avant d’en ajouter." };
  }

  friends.push({
    code,
    addedAt: Date.now(),
    pseudo: profile.pseudo,
    battleCardId: profile.battleCardId,
  });
  saveFriends(friends);
  return { ok: true };
}

/**
 * Envoie une demande d’ami (pas d’ajout immédiat).
 * @returns {Promise<{ ok: true, already?: boolean } | { ok: false, error: string }>}
 */
export async function requestFriendByCode(rawCode) {
  const code = normalizeCode(rawCode);
  if (!code) {
    return { ok: false, error: "Entre un code à 4 chiffres." };
  }

  const own = getFriendCode();
  if (code === own) {
    return { ok: false, error: "C’est ton propre code." };
  }

  const friends = readFriends();
  if (friends.some((f) => f.code === code)) {
    return { ok: false, error: "Cet ami est déjà dans ta liste." };
  }
  if (friends.length >= MAX_FRIENDS) {
    return { ok: false, error: "Liste pleine — retire un ami avant d’en ajouter." };
  }

  if (isLobbyApiBackedOff()) {
    return {
      ok: false,
      error: "Serveur indisponible — lance npm run dev pour envoyer une demande.",
    };
  }

  const profile = await fetchFriendProfile(code);
  if (!profile) {
    return {
      ok: false,
      error: "Ce code n’existe pas. Ton ami doit ouvrir le jeu au moins une fois, puis te donner le code de son profil.",
    };
  }

  const fromPseudo = getSavedPseudo() || "Joueur";
  const res = await sendFriendRequest({
    fromCode: own,
    toCode: code,
    fromPseudo,
  });

  if (!res?.ok) {
    if (res?.error === "unknown_code") {
      return {
        ok: false,
        error: "Ce code n’existe pas. Ton ami doit ouvrir le jeu au moins une fois.",
      };
    }
    return { ok: false, error: "Impossible d’envoyer la demande — réessaie." };
  }

  return { ok: true, already: Boolean(res.already) };
}

export function patchFriend(code, fields) {
  const target = normalizeCode(code);
  if (!target || !fields || typeof fields !== "object") return false;
  const friends = readFriends();
  const i = friends.findIndex((f) => f.code === target);
  if (i < 0) return false;
  const next = { ...friends[i] };
  if (typeof fields.pseudo === "string" && fields.pseudo.trim()) {
    next.pseudo = fields.pseudo.trim().slice(0, 24);
  }
  if (typeof fields.battleCardId === "string" && fields.battleCardId) {
    next.battleCardId = fields.battleCardId.slice(0, 64);
  }
  friends[i] = next;
  saveFriends(friends);
  return true;
}

export function isPlaceholderFriendPseudo(pseudo) {
  const p = String(pseudo ?? "").trim();
  if (!p) return true;
  if (/^Joueur$/i.test(p)) return true;
  if (/^Joueur\s+\d{4}$/i.test(p)) return true;
  if (/^Ami\s+\d{4}$/i.test(p)) return true;
  return false;
}

export function friendDisplayName(friend, online, directory) {
  const fromRemote = online?.pseudo?.trim();
  if (fromRemote && !isPlaceholderFriendPseudo(fromRemote)) return fromRemote;
  const saved = friend.pseudo?.trim();
  if (saved && !isPlaceholderFriendPseudo(saved)) return saved;
  const fromDir = directory?.pseudo?.trim();
  if (fromDir && !isPlaceholderFriendPseudo(fromDir)) return fromDir;
  return `Ami ${friend.code}`;
}

export function friendBattleCardId(friend, online, directory) {
  return (
    online?.battleCardId || friend.battleCardId || directory?.battleCardId || "cubes-violet"
  );
}