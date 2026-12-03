import { pseudoInitial } from "../profile/profile-store.js";
import {
  fetchFriendInbox,
  respondFriendRequest,
} from "../play/play-lobby-api.js";
import { connectPartySocket, onPartySocketMessage } from "../play/party-socket.js";
import { addFriendFromProfile, getFriendCode } from "./friends-store.js";

const POLL_MS = 3200;

let pollTimer = null;
let socketBound = false;
let onRequestsChange = null;

function ensureSocket() {
  if (socketBound) {
    connectPartySocket();
    return;
  }
  socketBound = true;
  onPartySocketMessage((msg) => {
    if (msg.type === "friend:request" || msg.type === "friend:accepted" || msg.type === "friend:refused") {
      syncFriendInbox();
      if (msg.type === "friend:accepted" && msg.friend?.code) {
        const res = addFriendFromProfile(msg.friend);
        if (res.ok) onRequestsChange?.({ added: msg.friend, toast: "Nouvel ami ajouté !" });
      }
      if (msg.type === "friend:refused" && !msg.local && msg.toCode) {
        onRequestsChange?.({ refused: msg.toCode, toast: "Demande d’ami refusée." });
      }
    }
  });
  connectPartySocket();
}

export function setFriendRequestsListener(fn) {
  onRequestsChange = fn;
}

export async function syncFriendInbox() {
  const code = getFriendCode();
  const { inbox } = await fetchFriendInbox(code);
  renderFriendRequests(inbox || []);
  return inbox || [];
}

export function startFriendRequestPolling() {
  ensureSocket();
  if (pollTimer) return;
  syncFriendInbox();
  pollTimer = setInterval(syncFriendInbox, POLL_MS);
}

export function stopFriendRequestPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function renderFriendRequests(inbox) {
  const section = document.getElementById("friends-requests-section");
  const list = document.getElementById("friends-requests-list");
  if (!section || !list) return;

  const pending = inbox.filter((r) => r.status === "pending");
  list.replaceChildren();

  const show = pending.length > 0;
  section.hidden = !show;
  section.classList.toggle("hidden", !show);

  for (const req of pending) {
    const li = document.createElement("li");
    li.className = "friends-request-item";

    const name = req.fromPseudo?.trim() || `Ami ${req.fromCode}`;
    const avatar = document.createElement("span");
    avatar.className = "friends-request-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = pseudoInitial(name);

    const body = document.createElement("div");
    body.className = "friends-request-body";

    const title = document.createElement("p");
    title.className = "friends-request-title";
    title.textContent = name;

    const sub = document.createElement("p");
    sub.className = "friends-request-sub";
    sub.textContent = `Code ${req.fromCode} — veut t’ajouter`;

    body.append(title, sub);

    const actions = document.createElement("div");
    actions.className = "friends-request-actions";

    const acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "friends-request-btn friends-request-btn--accept";
    acceptBtn.textContent = "Accepter";
    acceptBtn.addEventListener("click", () => respondRequest(req, true));

    const refuseBtn = document.createElement("button");
    refuseBtn.type = "button";
    refuseBtn.className = "friends-request-btn friends-request-btn--refuse";
    refuseBtn.textContent = "Refuser";
    refuseBtn.addEventListener("click", () => respondRequest(req, false));

    actions.append(acceptBtn, refuseBtn);
    li.append(avatar, body, actions);
    list.append(li);
  }
}

async function respondRequest(req, accept) {
  const code = getFriendCode();
  const res = await respondFriendRequest({ id: req.id, code, accept });
  if (!res?.ok) {
    onRequestsChange?.({ toast: "Impossible de répondre — réessaie.", error: true });
    await syncFriendInbox();
    return;
  }
  if (accept && res.friend) {
    addFriendFromProfile(res.friend);
    onRequestsChange?.({ added: res.friend, toast: `${res.friend.pseudo || "Ami"} ajouté à ta liste !` });
  } else if (!accept) {
    onRequestsChange?.({ toast: "Demande refusée." });
  }
  await syncFriendInbox();
  onRequestsChange?.({ refresh: true });
}