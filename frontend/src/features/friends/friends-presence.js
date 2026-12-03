import { getSavedPseudo, getEquippedCardId } from "../profile/profile-store.js";
import {
  getFriendCode,
  getFriends,
  isPlaceholderFriendPseudo,
  patchFriend,
} from "./friends-store.js";
import {
  createLocalPresenceBus,
  fetchFriendProfile,
  fetchLobbyPlayers,
  isLobbyApiBackedOff,
  lobbyPulse,
  onLocalPresence,
  publishLocalPresence,
} from "../play/play-lobby-api.js";
import { getPublicProfile, registerOwnPublicProfile } from "./friends-profile-directory.js";

const PULSE_MS = 5000;

let presenceTimer = null;
let localBc = null;
let localPeers = new Map();
const friendsUiListeners = new Set();

function ensurePresenceBus() {
  if (localBc) return localBc;
  localBc = createLocalPresenceBus();
  onLocalPresence(localBc, (data) => {
    if (!data?.code) return;
    localPeers.set(data.code, data);
    if (data.pseudo) {
      registerOwnPublicProfile({
        code: data.code,
        pseudo: data.pseudo,
        battleCardId: data.battleCardId,
      });
    }
  });
  return localBc;
}

export async function pulseSocialPresence() {
  const code = getFriendCode();
  const pseudo = getSavedPseudo() || "Joueur";
  const battleCardId = getEquippedCardId();
  await lobbyPulse({ code, pseudo, battleCardId });
  registerOwnPublicProfile({ code, pseudo, battleCardId });
  ensurePresenceBus();
  publishLocalPresence(localBc, { code, pseudo, battleCardId, at: Date.now() });
}

/** @returns {Map<string, { code: string, pseudo?: string, battleCardId?: string }>} */
export async function fetchFriendsPresenceMap() {
  const { players, offline } = await fetchLobbyPlayers();
  const map = new Map();
  if (!offline) {
    for (const p of players) {
      if (p?.code) map.set(p.code, p);
    }
  } else {
    ensurePresenceBus();
    for (const [code, peer] of localPeers) {
      map.set(code, { code, pseudo: peer.pseudo, battleCardId: peer.battleCardId });
    }
    for (const p of players) {
      if (p?.code) map.set(p.code, p);
    }
  }
  return map;
}

export async function syncFriendProfilesFromPresence() {
  const map = await fetchFriendsPresenceMap();
  const skipApi = isLobbyApiBackedOff();
  for (const friend of getFriends()) {
    const remote = map.get(friend.code);
    const directory = getPublicProfile(friend.code);
    const api = skipApi ? null : await fetchFriendProfile(friend.code);

    const pseudoCandidates = [
      remote?.pseudo,
      api?.pseudo,
      directory?.pseudo,
      friend.pseudo,
    ];
    const pseudo =
      pseudoCandidates
        .map((p) => p?.trim())
        .find((p) => p && !isPlaceholderFriendPseudo(p)) || undefined;

    const battleCardId =
      remote?.battleCardId ||
      api?.battleCardId ||
      directory?.battleCardId ||
      friend.battleCardId;

    const patch = {};
    if (pseudo) patch.pseudo = pseudo;
    if (battleCardId) patch.battleCardId = battleCardId;
    if (Object.keys(patch).length) patchFriend(friend.code, patch);
  }
  return map;
}

export function getFriendDirectoryProfile(code) {
  return getPublicProfile(code);
}

async function presenceTick() {
  await pulseSocialPresence();
  await syncFriendProfilesFromPresence();
  for (const fn of friendsUiListeners) fn();
}

export function ensureSocialPresenceLoop() {
  if (presenceTimer) return;
  presenceTick();
  presenceTimer = setInterval(presenceTick, PULSE_MS);
}

export function startFriendsPresencePolling(onTick) {
  ensureSocialPresenceLoop();
  if (typeof onTick === "function") friendsUiListeners.add(onTick);
}

export function stopFriendsPresencePolling() {
  friendsUiListeners.clear();
}