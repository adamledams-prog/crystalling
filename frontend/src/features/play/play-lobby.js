import {
  friendBattleCardId,
  friendDisplayName,
  getFriends,
} from "../friends/friends-store.js";
import {
  getFriendDirectoryProfile,
  syncFriendProfilesFromPresence,
} from "../friends/friends-presence.js";
import { buildFriendMiniCard, ensureBattleCardsReady } from "../profile/profile.js";
import { pseudoInitial } from "../profile/profile-store.js";
import { lobbyPulse } from "./play-lobby-api.js";
import { getFriendCode } from "../friends/friends-store.js";
import { getSavedPseudo, getEquippedCardId } from "../profile/profile-store.js";
import {
  inviteFriendToParty,
  isWaitingForFriend,
  refreshPartyInviteState,
  setPartyInviteOutboxListener,
  startPartyInviteLoop,
} from "./party-invite.js";

const TRANSITION_MS = 1400;

let transitionEl = null;
let onBack = null;
/** @type {string | null} */
let selectedFriendCode = null;
let serverOffline = false;

function toast(message, { error = false } = {}) {
  const el = document.getElementById("play-lobby-toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  el.classList.remove("hidden", "play-lobby-toast--error");
  if (error) el.classList.add("play-lobby-toast--error");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    el.hidden = true;
    el.classList.add("hidden");
  }, 2800);
}

function setPlayStatus(text) {
  const status = document.getElementById("play-lobby-status");
  if (status) status.textContent = text;
}

function renderFriendsList() {
  const list = document.getElementById("play-lobby-friends");
  const empty = document.getElementById("play-lobby-empty");
  if (!list) return;

  const friends = getFriends();
  list.replaceChildren();

  if (empty) {
    const show = friends.length === 0;
    empty.hidden = !show;
    empty.classList.toggle("hidden", !show);
  }

  if (!friends.length) {
    setPlayStatus("Ajoute des amis depuis le hub pour lancer une partie.");
    return;
  }

  setPlayStatus(
    serverOffline
      ? "Serveur hors ligne — lance le backend pour inviter à distance."
      : "Touche un ami ou le bouton Partie pour l’inviter."
  );

  for (const friend of friends) {
    const directory = getFriendDirectoryProfile(friend.code);
    const displayName = friendDisplayName(friend, null, directory);
    const selected = selectedFriendCode === friend.code;
    const waiting = isWaitingForFriend(friend.code);

    const li = document.createElement("li");
    li.className = "play-lobby-friend";
    if (selected) li.classList.add("play-lobby-friend--selected");
    if (waiting) li.classList.add("play-lobby-friend--waiting");

    const cardWrap = document.createElement("div");
    cardWrap.className = "play-lobby-friend-card";
    const miniCard = buildFriendMiniCard(friendBattleCardId(friend, null, directory), {
      name: displayName,
    });
    if (miniCard) cardWrap.append(miniCard);

    const main = document.createElement("div");
    main.className = "play-lobby-friend-main";

    const avatar = document.createElement("span");
    avatar.className = "play-lobby-friend-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = pseudoInitial(displayName);

    const meta = document.createElement("div");
    const title = document.createElement("p");
    title.className = "play-lobby-friend-name";
    title.textContent = displayName;

    const sub = document.createElement("p");
    sub.className = "play-lobby-friend-sub";
    if (waiting) sub.textContent = "En attente de l’autre…";
    else if (selected) sub.textContent = "Partie — prêt à inviter";
    else sub.textContent = `Code ${friend.code}`;

    meta.append(title, sub);
    main.append(avatar, meta);

    const action = document.createElement("div");
    action.className = "play-lobby-friend-action";

    const sendPartyInvite = async () => {
      const res = await inviteFriendToParty(friend.code);
      if (!res.ok) {
        toast("Invitation impossible — serveur indisponible.", { error: true });
        return;
      }
      selectedFriendCode = friend.code;
      toast(res.already ? "Invitation déjà envoyée." : "En attente de l’autre…");
      await refreshPartyInviteState();
      renderFriendsList();
    };

    if (waiting) {
      const wait = document.createElement("p");
      wait.className = "play-lobby-waiting-label";
      wait.textContent = "En attente…";
      action.append(wait);
    } else {
      const partyBtn = document.createElement("button");
      partyBtn.type = "button";
      partyBtn.className = "play-lobby-btn play-lobby-btn--party";
      partyBtn.textContent = "Partie";
      partyBtn.disabled = serverOffline;
      partyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        sendPartyInvite();
      });
      action.append(partyBtn);
    }

    li.addEventListener("click", (e) => {
      if (e.target.closest(".play-lobby-btn--party")) return;
      if (waiting) return;
      selectedFriendCode = selected ? null : friend.code;
      renderFriendsList();
      if (!selected) {
        toast(`${displayName} — touche Partie pour inviter.`);
      }
    });

    li.append(cardWrap, main, action);
    list.append(li);
  }
}

export async function refreshLobbyUi() {
  await ensureBattleCardsReady();
  await syncFriendProfilesFromPresence();
  renderFriendsList();
}

async function pulsePresence() {
  const code = getFriendCode();
  const pseudo = getSavedPseudo() || "Joueur";
  const battleCardId = getEquippedCardId();
  const res = await lobbyPulse({ code, pseudo, battleCardId });
  serverOffline = Boolean(res?.offline);
  return res;
}

function runTransition(done) {
  transitionEl = transitionEl || document.getElementById("play-enter-transition");
  if (!transitionEl) {
    done();
    return;
  }
  transitionEl.classList.remove("hidden");
  transitionEl.hidden = false;
  transitionEl.classList.add("play-enter--active");
  const label = transitionEl.querySelector(".play-enter-label");
  if (label) label.textContent = "Préparation de la partie…";
  setTimeout(() => {
    transitionEl.classList.remove("play-enter--active");
    transitionEl.classList.add("hidden");
    transitionEl.hidden = true;
    if (label) label.textContent = "Préparation de la partie…";
    done();
  }, TRANSITION_MS);
}

export function initPlayLobbyUi({ onLeave } = {}) {
  onBack = onLeave;

  setPartyInviteOutboxListener(() => {
    renderFriendsList();
  });

  document.getElementById("play-lobby-back")?.addEventListener("click", () => {
    onBack?.();
  });
}

/** Quitte l’écran Partie sans annuler l’invitation ni la présence serveur. */
export function leavePlayScreen() {
  selectedFriendCode = null;
}

export function enterPlayLobbyWithTransition(showScreen) {
  runTransition(async () => {
    showScreen?.();
    startPartyInviteLoop();
    await pulsePresence();
    await refreshPartyInviteState();
    await refreshLobbyUi();
  });
}

export async function onPlayLobbyOpen() {
  startPartyInviteLoop();
  await pulsePresence();
  await refreshPartyInviteState();
  await refreshLobbyUi();
}