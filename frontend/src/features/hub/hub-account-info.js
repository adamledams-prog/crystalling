import {
  getActiveAccountMeta,
  getGiftsRedeemedCount,
} from "../accounts/account-store.js";

function formatAccountSince(createdAt) {
  const ts = Number(createdAt);
  const d = Number.isFinite(ts) && ts > 0 ? new Date(ts) : new Date();
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

function renderAccountInfoPopover() {
  const sinceEl = document.getElementById("hub-account-info-since");
  const giftsEl = document.getElementById("hub-account-info-gifts");
  const meta = getActiveAccountMeta();
  if (sinceEl) sinceEl.textContent = formatAccountSince(meta?.createdAt);
  if (giftsEl) giftsEl.textContent = String(getGiftsRedeemedCount());
}

function setInfoOpen(open) {
  const pop = document.getElementById("hub-account-info-pop");
  const btn = document.getElementById("btn-hub-account-info");
  if (!pop || !btn) return;
  pop.classList.toggle("hidden", !open);
  pop.hidden = !open;
  btn.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) renderAccountInfoPopover();
}

export function closeHubAccountInfo() {
  setInfoOpen(false);
}

export function initHubAccountInfoUi() {
  const btn = document.getElementById("btn-hub-account-info");
  const pop = document.getElementById("hub-account-info-pop");
  btn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = Boolean(pop?.hidden);
    setInfoOpen(open);
  });

  document.addEventListener("click", (e) => {
    if (pop?.hidden) return;
    const t = e.target;
    if (t instanceof Node && (pop.contains(t) || btn?.contains(t))) return;
    closeHubAccountInfo();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && pop && !pop.hidden) closeHubAccountInfo();
  });

  window.addEventListener("guerre-account-info-change", () => {
    if (pop && !pop.hidden) renderAccountInfoPopover();
  });
}