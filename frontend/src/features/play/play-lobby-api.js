const DEFAULT_BASE = "";
const API_OFFLINE_BACKOFF_MS = 25_000;

let apiOfflineUntil = 0;

function apiBase() {
  const env = import.meta.env.VITE_LOBBY_API;
  if (env && typeof env === "string") return env.replace(/\/$/, "");
  return DEFAULT_BASE;
}

function markApiOffline() {
  apiOfflineUntil = Date.now() + API_OFFLINE_BACKOFF_MS;
}

function markApiOnline() {
  apiOfflineUntil = 0;
}

export function isLobbyApiBackedOff() {
  return Date.now() < apiOfflineUntil;
}

async function lobbyFetch(path, init) {
  if (isLobbyApiBackedOff()) {
    return { ok: false, offline: true, skipped: true };
  }
  const url = `${apiBase()}${path}`;
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
    if (!res.ok) {
      if (res.status >= 502 || res.status === 0) markApiOffline();
      return { ok: false, offline: res.status >= 502 };
    }
    markApiOnline();
    return await res.json();
  } catch {
    markApiOffline();
    return { ok: false, offline: true };
  }
}

export async function lobbyPulse({ code, pseudo, battleCardId }) {
  return lobbyFetch("/api/lobby/pulse", {
    method: "POST",
    body: JSON.stringify({ code, pseudo, battleCardId }),
  });
}

export async function lobbyLeave({ code }) {
  return lobbyFetch("/api/lobby/leave", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export async function fetchFriendProfile(code) {
  const data = await lobbyFetch(`/api/lobby/profile?code=${encodeURIComponent(code)}`);
  if (!data?.ok || !data.profile) return null;
  return data.profile;
}

export async function fetchLobbyPlayers() {
  const data = await lobbyFetch("/api/lobby/players");
  if (!data?.ok) return { players: [], offline: Boolean(data?.offline) };
  return { players: data.players || [], offline: false };
}

export async function sendJoinRequest({ fromCode, toCode, fromPseudo }) {
  return lobbyFetch("/api/lobby/request", {
    method: "POST",
    body: JSON.stringify({ fromCode, toCode, fromPseudo }),
  });
}

export async function fetchLobbyInbox(code) {
  const data = await lobbyFetch(`/api/lobby/inbox?code=${encodeURIComponent(code)}`);
  if (!data?.ok) return { inbox: [], offline: Boolean(data?.offline) };
  return { inbox: data.inbox || [], offline: false };
}

export async function fetchLobbyOutbox(code) {
  const data = await lobbyFetch(`/api/lobby/outbox?code=${encodeURIComponent(code)}`);
  if (!data?.ok) return { ok: false, offline: Boolean(data?.offline), pending: [], settled: [] };
  return {
    ok: true,
    offline: false,
    pending: data.pending || [],
    settled: data.settled || [],
  };
}

export async function respondJoinRequest({ id, code, accept }) {
  return lobbyFetch("/api/lobby/respond", {
    method: "POST",
    body: JSON.stringify({ id, code, accept }),
  });
}

export async function sendFriendRequest({ fromCode, toCode, fromPseudo }) {
  return lobbyFetch("/api/lobby/friend-request", {
    method: "POST",
    body: JSON.stringify({ fromCode, toCode, fromPseudo }),
  });
}

export async function fetchFriendInbox(code) {
  const data = await lobbyFetch(`/api/lobby/friend-inbox?code=${encodeURIComponent(code)}`);
  if (!data?.ok) return { inbox: [], offline: Boolean(data?.offline) };
  return { inbox: data.inbox || [], offline: false };
}

export async function respondFriendRequest({ id, code, accept }) {
  return lobbyFetch("/api/lobby/friend-respond", {
    method: "POST",
    body: JSON.stringify({ id, code, accept }),
  });
}

export async function fetchLobbyParty(code) {
  const data = await lobbyFetch(`/api/lobby/party?code=${encodeURIComponent(code)}`);
  if (!data?.ok) return { party: null, offline: Boolean(data?.offline) };
  return { party: data.party ?? null, offline: false };
}

export async function leaveLobbyParty(code) {
  return lobbyFetch("/api/lobby/party/leave", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export async function setLobbyPartyReady(code, ready = true) {
  return lobbyFetch("/api/lobby/party/ready", {
    method: "POST",
    body: JSON.stringify({ code, ready }),
  });
}

const BC_NAME = "guerre-play-lobby";

/** Présence locale (même appareil / onglets) si le serveur est hors ligne. */
export function createLocalPresenceBus() {
  if (typeof BroadcastChannel === "undefined") return null;
  const bc = new BroadcastChannel(BC_NAME);
  return bc;
}

export function publishLocalPresence(bc, payload) {
  try {
    bc?.postMessage({ type: "presence", ...payload });
  } catch {
    /* ignore */
  }
}

export function onLocalPresence(bc, handler) {
  if (!bc) return () => {};
  const fn = (ev) => {
    if (ev.data?.type === "presence") handler(ev.data);
  };
  bc.addEventListener("message", fn);
  return () => bc.removeEventListener("message", fn);
}