import { getFriendCode } from "../friends/friends-store.js";
import { getSavedPseudo } from "../profile/profile-store.js";
import {
  fetchLobbyInbox,
  fetchLobbyOutbox,
  respondJoinRequest,
  sendJoinRequest,
} from "./play-lobby-api.js";
import { connectPartySocket, onPartySocketMessage } from "./party-socket.js";
import { enterPartyRoom, onPartyRoomEnded, onPartyRoomSocketUpdate } from "./party-room.js";
import { fetchLobbyParty } from "./play-lobby-api.js";

const POLL_MS = 2800;

let pollTimer = null;
let onOutboxChange = null;
/** @type {Set<string>} codes amis en attente côté inviteur */
const waitingFriendCodes = new Set();
const seenSettledIds = new Set();

function ownCode() {
  return getFriendCode();
}

function ownPseudo() {
  return getSavedPseudo() || "Joueur";
}

export function isWaitingForFriend(friendCode) {
  return waitingFriendCodes.has(friendCode);
}

export function setWaitingForFriend(friendCode, waiting) {
  if (waiting) waitingFriendCodes.add(friendCode);
  else waitingFriendCodes.delete(friendCode);
}

function hideInviteBanner() {
  const el = document.getElementById("game-invite-banner");
  if (!el) return;
  el.classList.add("hidden");
  el.hidden = true;
}

function showInviteBanner(req) {
  const el = document.getElementById("game-invite-banner");
  const text = document.getElementById("game-invite-text");
  if (!el || !text) return;

  const pseudo = req.fromPseudo || "Un joueur";
  text.textContent = `${pseudo} t’invite.`;
  el.dataset.requestId = req.id;
  el.dataset.fromCode = req.fromCode;
  el.classList.remove("hidden");
  el.hidden = false;
}

function renderInviteBanner(inbox) {
  const pending = (inbox || []).filter((r) => r.status === "pending");
  if (!pending.length) {
    hideInviteBanner();
    return;
  }
  showInviteBanner(pending[0]);
}

async function syncOutboxWaiting() {
  const code = ownCode();
  const data = await fetchLobbyOutbox(code);
  if (!data?.ok) return;

  waitingFriendCodes.clear();
  for (const r of data.pending || []) {
    if (r.toCode) waitingFriendCodes.add(r.toCode);
  }

  for (const r of data.settled || []) {
    if (r.toCode) waitingFriendCodes.delete(r.toCode);
    if (seenSettledIds.has(r.id)) continue;
    seenSettledIds.add(r.id);
    if (r.status === "accepted") {
      showGameInviteToast("L’autre a accepté — ouverture de la salle…");
      const { party } = await fetchLobbyParty(ownCode());
      if (party) await enterPartyRoom(party, { force: true });
    } else if (r.status === "refused") {
      showGameInviteToast("Invitation refusée.", { error: true });
    }
  }

  onOutboxChange?.(data);
}

async function partyInviteTick() {
  const code = ownCode();
  const { inbox } = await fetchLobbyInbox(code);
  renderInviteBanner(inbox);
  await syncOutboxWaiting();
}

let socketBound = false;

function ensurePartySocket() {
  if (socketBound) {
    connectPartySocket();
    return;
  }
  socketBound = true;
  onPartySocketMessage((msg) => {
    if (msg.type === "invite" && msg.invite?.status === "pending") {
      showInviteBanner(msg.invite);
    }
    if (msg.type === "invite:sent" && msg.invite?.toCode) {
      waitingFriendCodes.add(msg.invite.toCode);
      onOutboxChange?.();
    }
    if (msg.type === "invite:responded") {
      partyInviteTick();
    }
    if (msg.type === "party:update" && msg.party) {
      onPartyRoomSocketUpdate(msg.party);
    }
    if (msg.type === "party:ended") {
      onPartyRoomEnded(msg);
    }
  });
  connectPartySocket();
}

export function startPartyInviteLoop() {
  ensurePartySocket();
  if (pollTimer) return;
  partyInviteTick();
  pollTimer = setInterval(partyInviteTick, POLL_MS);
}

/** Resynchronise invitations en cours (écran Partie, retour hub, etc.). */
export async function refreshPartyInviteState() {
  await partyInviteTick();
}

export function stopPartyInviteLoop() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

export function setPartyInviteOutboxListener(fn) {
  onOutboxChange = fn;
}

/**
 * Envoie une invitation partie à un ami.
 * @returns {Promise<{ ok: boolean, waiting?: boolean, error?: string }>}
 */
export async function inviteFriendToParty(friendCode) {
  const fromCode = ownCode();
  const fromPseudo = ownPseudo();
  const res = await sendJoinRequest({ fromCode, toCode: friendCode, fromPseudo });
  if (!res?.ok) {
    return { ok: false, error: res?.offline ? "offline" : "send_failed" };
  }
  setWaitingForFriend(friendCode, true);
  await syncOutboxWaiting();
  return { ok: true, waiting: true, already: Boolean(res.already) };
}

export function initGameInviteBanner() {
  document.getElementById("game-invite-accept")?.addEventListener("click", async () => {
    const el = document.getElementById("game-invite-banner");
    const id = el?.dataset.requestId;
    if (!id) return;
    const res = await respondJoinRequest({ id, code: ownCode(), accept: true });
    if (res?.ok) {
      hideInviteBanner();
      if (res.party) await enterPartyRoom(res.party, { force: true });
      else {
        const { party } = await fetchLobbyParty(ownCode());
        if (party) await enterPartyRoom(party, { force: true });
      }
      showGameInviteToast("Partie acceptée — bienvenue dans la salle !");
    } else showGameInviteToast("Impossible d’accepter.", { error: true });
    partyInviteTick();
  });

  document.getElementById("game-invite-refuse")?.addEventListener("click", async () => {
    const el = document.getElementById("game-invite-banner");
    const id = el?.dataset.requestId;
    if (!id) return;
    await respondJoinRequest({ id, code: ownCode(), accept: false });
    hideInviteBanner();
    partyInviteTick();
  });
}

function showGameInviteToast(message, { error = false } = {}) {
  const el = document.getElementById("game-invite-toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  el.classList.remove("hidden", "game-invite-toast--error");
  if (error) el.classList.add("game-invite-toast--error");
  clearTimeout(showGameInviteToast._t);
  showGameInviteToast._t = setTimeout(() => {
    el.hidden = true;
    el.classList.add("hidden");
  }, 2600);
}