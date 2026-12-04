import {
  createAdditionalAccount,
  getAccountDisplayName,
  getActiveAccountId,
  listAccountMeta,
  switchAccount,
} from "./account-store.js";
import { closeHubAccountInfo } from "../hub/hub-account-info.js";
import { closeProfilePanel } from "../profile/profile.js";

let panelOpen = false;
let onAccountChange = () => {};

function getEls() {
  return {
    panel: document.getElementById("accounts-panel"),
    backdrop: document.getElementById("accounts-backdrop"),
    list: document.getElementById("accounts-list"),
    empty: document.getElementById("accounts-empty"),
  };
}

function closeAccountsPanel() {
  const { panel } = getEls();
  if (!panel) return;
  panelOpen = false;
  panel.classList.add("hidden");
  panel.hidden = true;
  const profilePanel = document.getElementById("profile-panel");
  if (profilePanel && !profilePanel.hidden) {
    document.getElementById("btn-accounts")?.focus();
  } else {
    document.getElementById("hub-profile")?.focus();
  }
}

function openAccountsPanel() {
  const { panel } = getEls();
  if (!panel) return;
  panelOpen = true;
  renderAccountsList();
  panel.classList.remove("hidden");
  panel.hidden = false;
}

export function renderAccountsList() {
  const { list, empty } = getEls();
  if (!list) return;

  const activeId = getActiveAccountId();
  const accounts = listAccountMeta();
  list.replaceChildren();

  if (empty) {
    const show = accounts.length === 0;
    empty.hidden = !show;
    empty.classList.toggle("hidden", !show);
  }

  for (const acc of accounts) {
    const li = document.createElement("li");
    li.className = "accounts-item";
    if (acc.id === activeId) li.classList.add("accounts-item--active");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "accounts-item-btn";
    const name = getAccountDisplayName(acc);
    const suffix = acc.id === activeId ? " (actif)" : "";
    btn.setAttribute("aria-label", `Compte ${name}${suffix}`);
    if (acc.id === activeId) btn.setAttribute("aria-current", "true");

    const avatar = document.createElement("span");
    avatar.className = "accounts-item-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = (name[0] || "?").toUpperCase();

    const label = document.createElement("span");
    label.className = "accounts-item-label";
    label.textContent = name;

    const code = document.createElement("span");
    code.className = "accounts-item-sub";
    code.textContent =
      acc.id === activeId ? "Compte actif sur cet appareil" : "Toucher pour changer";

    btn.append(avatar, label, code);
    btn.addEventListener("click", () => {
      if (acc.id === activeId) return;
      if (switchAccount(acc.id)) {
        closeAccountsPanel();
        onAccountChange();
      }
    });

    li.append(btn);
    list.append(li);
  }
}

export function initAccountsUi({ onAccountChange: onChange } = {}) {
  onAccountChange = onChange ?? (() => {});

  document.getElementById("btn-accounts")?.addEventListener("click", () => {
    closeHubAccountInfo();
    closeProfilePanel();
    openAccountsPanel();
  });

  document.getElementById("accounts-close")?.addEventListener("click", closeAccountsPanel);
  document.getElementById("accounts-backdrop")?.addEventListener("click", closeAccountsPanel);

  document.getElementById("btn-add-account")?.addEventListener("click", () => {
    createAdditionalAccount();
    closeAccountsPanel();
    onAccountChange({ newAccount: true });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !panelOpen) return;
    closeAccountsPanel();
  });
}