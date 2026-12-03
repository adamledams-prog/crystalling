import {
  formatFriendCode,
  friendBattleCardId,
  friendDisplayName,
  getFriendCode,
  getFriends,
  removeFriend,
  requestFriendByCode,
} from "./friends-store.js";
import {
  setFriendRequestsListener,
  startFriendRequestPolling,
  syncFriendInbox,
} from "./friends-requests.js";
import {
  fetchFriendsPresenceMap,
  getFriendDirectoryProfile,
  pulseSocialPresence,
  startFriendsPresencePolling,
  stopFriendsPresencePolling,
  syncFriendProfilesFromPresence,
} from "./friends-presence.js";
import { initProfileDirectorySync } from "./friends-profile-directory.js";
import { buildFriendMiniCard, ensureBattleCardsReady } from "../profile/profile.js";
import { pseudoInitial } from "../profile/profile-store.js";
import {
  inviteFriendToParty,
  isWaitingForFriend,
  refreshPartyInviteState,
  startPartyInviteLoop,
} from "../play/party-invite.js";

let addOpen = false;

function showToast(message, { error = false } = {}) {
  const toast = document.getElementById("friends-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.remove("hidden", "friends-toast--error");
  if (error) toast.classList.add("friends-toast--error");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.hidden = true;
    toast.classList.add("hidden");
  }, 2800);
}

function setAddHint(text) {
  const hint = document.getElementById("friends-add-hint");
  if (!hint) return;
  if (text) {
    hint.textContent = text;
    hint.hidden = false;
    hint.classList.remove("hidden");
  } else {
    hint.hidden = true;
    hint.classList.add("hidden");
    hint.textContent = "";
  }
}

function openAddFriendPanel() {
  const panel = document.getElementById("friends-add-panel");
  const input = document.getElementById("friends-add-input");
  if (!panel) return;
  addOpen = true;
  panel.classList.remove("hidden");
  panel.hidden = false;
  setAddHint("");
  if (input) {
    input.value = "";
    input.focus();
  }
}

function closeAddFriendPanel() {
  const panel = document.getElementById("friends-add-panel");
  if (!panel) return;
  addOpen = false;
  panel.classList.add("hidden");
  panel.hidden = true;
  setAddHint("");
}

export function refreshProfileFriendCode() {
  const el = document.getElementById("profile-friend-code");
  if (el) el.textContent = formatFriendCode(getFriendCode());
}

export async function renderFriendsList() {
  const list = document.getElementById("friends-list");
  const empty = document.getElementById("friends-empty");
  if (!list) return;

  await ensureBattleCardsReady();
  const presence = await fetchFriendsPresenceMap();
  await syncFriendProfilesFromPresence();

  const friends = getFriends();
  list.replaceChildren();

  if (empty) {
    const showEmpty = friends.length === 0;
    empty.hidden = !showEmpty;
    empty.classList.toggle("hidden", !showEmpty);
  }

  for (const friend of friends) {
    const online = presence.get(friend.code);
    const isOnline = Boolean(online);
    const directory = getFriendDirectoryProfile(friend.code);
    const displayName = friendDisplayName(friend, online, directory);

    const li = document.createElement("li");
    li.className = "friends-item";
    if (isOnline) li.classList.add("friends-item--online");

    const cardMount = document.createElement("div");
    cardMount.className = "friends-item-card-wrap";
    const miniCard = buildFriendMiniCard(friendBattleCardId(friend, online, directory), {
      name: displayName,
    });
    if (miniCard) cardMount.append(miniCard);

    const main = document.createElement("div");
    main.className = "friends-item-main";

    const avatar = document.createElement("span");
    avatar.className = "friends-item-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = pseudoInitial(displayName);

    const dot = document.createElement("span");
    dot.className = "friends-item-online-dot";
    dot.setAttribute("aria-hidden", "true");
    dot.title = isOnline ? "En ligne" : "Hors ligne";

    const meta = document.createElement("div");
    meta.className = "friends-item-meta";

    const title = document.createElement("p");
    title.className = "friends-item-name";
    title.textContent = displayName;

    const code = document.createElement("p");
    code.className = "friends-item-code";
    code.textContent = `Code ${friend.code}`;

    const status = document.createElement("p");
    status.className = "friends-item-status";
    status.textContent = isOnline ? "En ligne" : "Hors ligne";
    status.setAttribute("aria-label", `Statut : ${status.textContent}`);

    meta.append(title, code, status);
    main.append(dot, avatar, meta);

    const actions = document.createElement("div");
    actions.className = "friends-item-actions";

    const waiting = isWaitingForFriend(friend.code);
    const partyBtn = document.createElement("button");
    partyBtn.type = "button";
    partyBtn.className = "friends-item-party";
    partyBtn.textContent = waiting ? "En attente…" : "Partie";
    partyBtn.disabled = waiting;
    partyBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const res = await inviteFriendToParty(friend.code);
      if (!res.ok) {
        showToast("Serveur indisponible — lance npm run dev avec l’API.", { error: true });
        return;
      }
      showToast(res.already ? "Invitation déjà envoyée." : "En attente de l’autre…");
      renderFriendsList();
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "friends-item-remove";
    removeBtn.setAttribute("aria-label", `Retirer ${displayName}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      removeFriend(friend.code);
      renderFriendsList();
      showToast("Ami retiré de la liste.");
    });

    actions.append(partyBtn, removeBtn);

    li.addEventListener("click", () => {
      if (waiting) return;
      showToast(`${displayName} — touche Partie pour l’inviter.`);
    });

    li.append(cardMount, main, actions);
    list.append(li);
  }
}

export function initFriendsUi() {
  initProfileDirectorySync();
  getFriendCode();
  refreshProfileFriendCode();

  setFriendRequestsListener((ev) => {
    if (ev?.toast) showToast(ev.toast, { error: Boolean(ev.error) });
    if (ev?.refresh || ev?.added) {
      syncFriendProfilesFromPresence().then(() => renderFriendsList());
    }
  });

  document.getElementById("friends-add-btn")?.addEventListener("click", openAddFriendPanel);
  document.getElementById("friends-add-close")?.addEventListener("click", closeAddFriendPanel);
  document.getElementById("friends-add-backdrop")?.addEventListener("click", closeAddFriendPanel);

  document.getElementById("friends-add-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("friends-add-input");
    const submit = e.target.querySelector(".friends-add-submit");
    if (submit) submit.disabled = true;
    setAddHint("Vérification du code…");
    const result = await requestFriendByCode(input?.value);
    if (submit) submit.disabled = false;
    if (!result.ok) {
      setAddHint(result.error);
      return;
    }
    closeAddFriendPanel();
    pulseSocialPresence();
    showToast(result.already ? "Demande déjà envoyée." : "Demande envoyée — en attente de réponse.");
  });

  const input = document.getElementById("friends-add-input");
  input?.addEventListener("input", () => {
    setAddHint("");
    if (!input) return;
    input.value = input.value.replace(/\D/g, "").slice(0, 4);
  });

  document.getElementById("profile-copy-friend-code")?.addEventListener("click", async () => {
    const code = formatFriendCode(getFriendCode());
    try {
      await navigator.clipboard.writeText(code);
      showProfileCopyToast();
    } catch {
      showProfileCopyToast("Sélectionne le code pour le copier.");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !addOpen) return;
    closeAddFriendPanel();
  });

  startFriendRequestPolling();
}

function showProfileCopyToast(message = "Code copié.") {
  const toast = document.getElementById("profile-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.remove("hidden");
  clearTimeout(showProfileCopyToast._t);
  showProfileCopyToast._t = setTimeout(() => {
    toast.hidden = true;
    toast.classList.add("hidden");
  }, 2200);
}

export function onFriendsScreenOpen() {
  getFriendCode();
  startPartyInviteLoop();
  startFriendRequestPolling();
  syncFriendInbox();
  refreshPartyInviteState().then(() => renderFriendsList());
  startFriendsPresencePolling(() => renderFriendsList());
}

export function onFriendsScreenClose() {
  stopFriendsPresencePolling();
}