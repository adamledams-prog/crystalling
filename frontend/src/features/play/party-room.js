import { getFriendCode } from "../friends/friends-store.js";
import { buildFriendMiniCard, ensureBattleCardsReady } from "../profile/profile.js";
import { getRosterCounts } from "../hub/roster.js";
import { fetchLobbyParty, leaveLobbyParty, setLobbyPartyReady } from "./play-lobby-api.js";
import {
  formatPartyRosterSummary,
  initPartyRosterUi,
  openPartyRosterPanel,
  syncPartyReadyButtons,
} from "./party-roster-ui.js";

export const PARTY_SLOT_COUNT = 10;
const STORAGE_ACTIVE_PARTY = "guerre_active_party";
const PARTY_SYNC_MS = 3500;

let showPartyScreen = null;
let onLeaveParty = null;
let onPartyNotify = null;
let partyUiDismissed = false;
let partySyncTimer = null;

export function initPartyRoomUi({ showPartyRoom, onBack, onNotify } = {}) {
  showPartyScreen = showPartyRoom;
  onLeaveParty = onBack;
  onPartyNotify = onNotify;
  const confirmReady = () => {
    void toggleSelfPartyReady();
  };
  initPartyRosterUi({ onReady: confirmReady });
  document.getElementById("party-room-quit")?.addEventListener("click", () => {
    void quitPartyCompletely();
  });
  document.getElementById("party-room-ready")?.addEventListener("click", () => {
    confirmReady();
  });
}

export function dismissPartyRoomUi() {
  partyUiDismissed = true;
  stopPartyRoomSync();
}

function clearPartyUiDismissed() {
  partyUiDismissed = false;
}

export function clearActivePartyLocal() {
  sessionStorage.removeItem(STORAGE_ACTIVE_PARTY);
  syncHubPartyRoomButton();
}

function saveActiveParty(party) {
  if (!party) return;
  try {
    sessionStorage.setItem(STORAGE_ACTIVE_PARTY, JSON.stringify(party));
  } catch {
    /* ignore */
  }
  syncHubPartyRoomButton();
}

export function syncHubPartyRoomButton() {
  const btn = document.getElementById("btn-salle");
  if (!btn) return;
  const party = getSavedActiveParty();
  const active = party?.state === "ready" && Boolean(party?.roster?.filter(Boolean).length);
  btn.classList.toggle("hidden", !active);
  btn.hidden = !active;
}

export function getSavedActiveParty() {
  try {
    const raw = sessionStorage.getItem(STORAGE_ACTIVE_PARTY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function partyRoomVisible() {
  const screen = document.getElementById("screen-party-room");
  return screen && !screen.hidden;
}

async function syncPartyFromServer() {
  const code = getFriendCode();
  const { party } = await fetchLobbyParty(code);
  if (!party) {
    handlePartyEnded({ silent: !partyRoomVisible() });
    return;
  }
  saveActiveParty(party);
  if (partyRoomVisible()) await renderPartyRoomGrid(party);
  else onPartyRoomSocketUpdate(party);
}

function startPartyRoomSync() {
  stopPartyRoomSync();
  syncPartyFromServer();
  partySyncTimer = setInterval(syncPartyFromServer, PARTY_SYNC_MS);
}

function stopPartyRoomSync() {
  if (partySyncTimer) {
    clearInterval(partySyncTimer);
    partySyncTimer = null;
  }
}

export function handlePartyEnded({ silent = false } = {}) {
  clearActivePartyLocal();
  dismissPartyRoomUi();
  stopPartyRoomSync();
  if (partyRoomVisible()) {
    onLeaveParty?.();
  }
  if (!silent) {
    showPartyToast("La partie est terminée.");
  }
}

function showPartyToast(message) {
  const screen = document.getElementById("screen-party-room");
  const onSalle = screen && !screen.hidden;
  const el = document.getElementById("party-room-toast");
  if (onSalle && el) {
    el.textContent = message;
    el.hidden = false;
    el.classList.remove("hidden");
    clearTimeout(showPartyToast._t);
    showPartyToast._t = setTimeout(() => {
      el.hidden = true;
      el.classList.add("hidden");
    }, 2800);
    return;
  }
  onPartyNotify?.(message);
}

function selfReadyInParty(party) {
  const ownCode = getFriendCode();
  const member = party?.roster?.find((m) => m?.code === ownCode);
  return Boolean(member?.ready);
}

export async function setSelfPartyReady(ready) {
  const code = getFriendCode();
  const data = await setLobbyPartyReady(code, ready);
  if (data?.party) {
    saveActiveParty(data.party);
    await renderPartyRoomGrid(data.party);
  } else {
    const saved = getSavedActiveParty();
    if (saved) await renderPartyRoomGrid(saved);
  }
  showPartyToast(
    ready ? "Tu es prêt — équipe enregistrée." : "Tu n'es plus prêt — tu peux encore modifier ton équipe.",
  );
}

export async function toggleSelfPartyReady() {
  const party = getSavedActiveParty();
  const next = !selfReadyInParty(party);
  await setSelfPartyReady(next);
}
export async function quitPartyCompletely() {
  const code = getFriendCode();
  await leaveLobbyParty(code);
  handlePartyEnded({ silent: true });
  showPartyToast("Tu as quitté — cette partie est finie.");
}

export async function enterPartyRoom(party, { force = false } = {}) {
  if (!party?.roster) return;
  if (partyUiDismissed && !force) return;
  clearPartyUiDismissed();
  await ensureBattleCardsReady();
  saveActiveParty(party);
  await renderPartyRoomGrid(party);
  showPartyScreen?.();
  startPartyRoomSync();
}

export async function tryRejoinPartyRoom() {
  const hadLocal = Boolean(getSavedActiveParty());
  const code = getFriendCode();
  const data = await fetchLobbyParty(code);
  if (data?.party?.state === "ready") {
    clearPartyUiDismissed();
    await enterPartyRoom(data.party, { force: true });
    return true;
  }
  clearActivePartyLocal();
  if (hadLocal) {
    showPartyToast("Cette partie est terminée — tu ne peux plus la rejoindre.");
  }
  return false;
}

export async function renderPartyRoomGrid(party) {
  const grid = document.getElementById("party-room-grid");
  const status = document.getElementById("party-room-status");
  if (!grid) return;

  const roster = party?.roster || [];
  grid.replaceChildren();

  const ownCode = getFriendCode();
  syncPartyReadyButtons(selfReadyInParty(party));
  const filled = roster.filter(Boolean).length;
  const teamLine = formatPartyRosterSummary();
  if (status) {
    const base =
      filled >= 2
        ? `${filled} joueur·euse·s sur ${PARTY_SLOT_COUNT} — prêt pour la suite.`
        : `En attente de joueurs… (${filled}/${PARTY_SLOT_COUNT})`;
    status.textContent = teamLine ? `${base} ${teamLine}` : base;
  }

  for (let i = 0; i < PARTY_SLOT_COUNT; i++) {
    const member = roster[i];
    const li = document.createElement("li");
    li.className = "party-room-slot";
    li.dataset.slot = String(i + 1);
    const isSelf = member?.code && member.code === ownCode;

    if (member?.code) {
      li.classList.add("party-room-slot--filled");
      if (isSelf) {
        li.classList.add("party-room-slot--self");
        const { attaquant, defenseur } = getRosterCounts();
        li.title = `Ton équipe : ${attaquant} attaquant(s), ${defenseur} défenseur(s) — touche pour équiper`;
      }
      const cardWrap = document.createElement("div");
      cardWrap.className = "party-room-slot-card";
      const card = buildFriendMiniCard(member.battleCardId, { name: member.pseudo });
      if (card) {
        card.classList.add("party-room-battle-card");
        cardWrap.append(card);
      }
      const ready = document.createElement("p");
      ready.className = `party-room-slot-ready${
        member.ready ? " party-room-slot-ready--yes" : " party-room-slot-ready--no"
      }`;
      ready.textContent = member.ready ? "Prêt" : "Pas prêt";

      const name = document.createElement("p");
      name.className = "party-room-slot-name";
      name.textContent = member.pseudo || `Ami ${member.code}`;
      if (isSelf) {
        const tag = document.createElement("span");
        tag.className = "party-room-slot-you";
        tag.textContent = "Toi — équiper";
        li.append(cardWrap, ready, name, tag);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "party-room-slot-hit";
        btn.setAttribute("aria-label", "Équiper mon équipe de Lorus");
        btn.addEventListener("click", () => openPartyRosterPanel());
        li.append(btn);
      } else {
        li.append(cardWrap, ready, name);
      }
      li.setAttribute("aria-label", `Joueur ${i + 1} : ${name.textContent}`);
    } else {
      li.classList.add("party-room-slot--empty");
      const placeholder = document.createElement("span");
      placeholder.className = "party-room-slot-placeholder";
      placeholder.textContent = String(i + 1);
      const name = document.createElement("p");
      name.className = "party-room-slot-name party-room-slot-name--empty";
      name.textContent = "Libre";
      li.append(placeholder, name);
      li.setAttribute("aria-label", `Place ${i + 1} libre`);
    }

    grid.append(li);
  }
}

export function onPartyRoomSocketUpdate(party) {
  if (!party?.roster) return;
  saveActiveParty(party);

  if (partyRoomVisible()) {
    renderPartyRoomGrid(party);
    return;
  }

  if (partyUiDismissed) return;

  enterPartyRoom(party, { force: true });
}

export function onPartyRoomEnded(msg) {
  const saved = getSavedActiveParty();
  if (msg?.partyId && saved?.id && msg.partyId !== saved.id) return;
  const who = msg?.byCode;
  const own = getFriendCode();
  const text =
    who && who !== own
      ? "Un joueur a quitté — la partie est terminée."
      : "La partie est terminée.";
  handlePartyEnded({ silent: true });
  showPartyToast(text);
}