import {
  equipRosterSlot,
  clearRosterSlot,
  getRosterCounts,
  renderPartyRosterBoard,
  renderHubRoster,
} from "../hub/roster.js";
import { openLorusEquipPicker } from "../hub/lorus-equip-picker.js";

let panelEl = null;
let onReadyClick = null;

function ensurePanel() {
  panelEl = document.getElementById("party-roster-panel");
}

function updateCountsLine() {
  /* compteur retiré de l’UI — conservé pour rafraîchissement futur */
}

export function openRosterSlotEquip(col, index) {
  void openLorusEquipPicker({
    col,
    slotIndex: index,
    onChoose: (ch) => {
      if (!ch) {
        clearRosterSlot(col, index);
      } else {
        equipRosterSlot(col, index, ch);
      }
      renderPartyRosterBoard(openRosterSlotEquip);
      renderHubRoster();
      updateCountsLine();
    },
  });
}

function syncRoomReadyButton() {
  const roomBtn = document.getElementById("party-room-ready");
  if (!roomBtn || !panelEl) return;
  const open = !panelEl.hidden;
  roomBtn.hidden = open;
  roomBtn.classList.toggle("hidden", open);
}

export function syncPartyReadyButtons(isReady) {
  const label = isReady ? "Arrêter prêt" : "Prêt";
  for (const id of ["party-room-ready", "party-roster-ready"]) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    btn.textContent = label;
    btn.setAttribute("aria-pressed", isReady ? "true" : "false");
    btn.classList.toggle("party-ready-btn--on", isReady);
  }
}

export function openPartyRosterPanel() {
  ensurePanel();
  if (!panelEl) return;
  renderPartyRosterBoard(openRosterSlotEquip);
  updateCountsLine();
  panelEl.classList.remove("hidden");
  panelEl.hidden = false;
  syncRoomReadyButton();
}

export function closePartyRosterPanel() {
  ensurePanel();
  if (!panelEl) return;
  panelEl.classList.add("hidden");
  panelEl.hidden = true;
  syncRoomReadyButton();
}

export function initPartyRosterUi({ onReady } = {}) {
  onReadyClick = onReady;
  ensurePanel();
  document.getElementById("party-roster-close")?.addEventListener("click", closePartyRosterPanel);
  document.getElementById("party-roster-backdrop")?.addEventListener("click", closePartyRosterPanel);
  document.getElementById("party-roster-ready")?.addEventListener("click", () => {
    closePartyRosterPanel();
    onReadyClick?.();
  });
}

export function formatPartyRosterSummary() {
  const { attaquant, defenseur } = getRosterCounts();
  if (!attaquant && !defenseur) return "";
  return `Ton équipe : ${attaquant}/6 attaquant(s), ${defenseur}/3 défenseur(s).`;
}