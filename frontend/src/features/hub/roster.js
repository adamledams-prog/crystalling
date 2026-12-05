/** Plateau : colonnes attaquant (6) / défenseur (3). */

import { applySkinPresentation, resolveLorusDisplaySrc } from "./lorus-skins.js";

export const STORAGE_ROSTER = "guerre_hub_roster";
const HUB_SLOT_COUNTS = { attaquant: 6, defenseur: 3 };

const hubRoster = {
  attaquant: Array(HUB_SLOT_COUNTS.attaquant).fill(null),
  defenseur: Array(HUB_SLOT_COUNTS.defenseur).fill(null),
};

let slotClickHandler = null;

function hubSlotCount(col) {
  return HUB_SLOT_COUNTS[col] ?? 3;
}

export function hubColumnForClasse(classe) {
  return classe === "defenseur" ? "defenseur" : "attaquant";
}

function normalizeEntry(entry) {
  if (!entry?.src) return null;
  return {
    id: entry.id || entry.src,
    src: entry.src,
    pixelSrc: entry.pixelSrc,
    name: entry.name || "",
    classe: entry.classe,
  };
}

function loadRosterFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_ROSTER);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data?.attaquant || !data?.defenseur) return;
    if (data.attaquant.length !== HUB_SLOT_COUNTS.attaquant) return;
    if (data.defenseur.length !== HUB_SLOT_COUNTS.defenseur) return;
    hubRoster.attaquant = data.attaquant.map(normalizeEntry);
    hubRoster.defenseur = data.defenseur.map(normalizeEntry);
  } catch {
    /* ignore */
  }
}

function saveRosterToStorage() {
  try {
    localStorage.setItem(
      STORAGE_ROSTER,
      JSON.stringify({
        attaquant: hubRoster.attaquant,
        defenseur: hubRoster.defenseur,
      })
    );
  } catch {
    /* ignore */
  }
}

function removeHubCharacterFromRoster(id) {
  if (!id) return;
  for (const col of ["attaquant", "defenseur"]) {
    const n = hubSlotCount(col);
    for (let i = 0; i < n; i++) {
      if (hubRoster[col][i]?.id === id) hubRoster[col][i] = null;
    }
  }
}

function nextHubSlotIndex(col) {
  const n = hubSlotCount(col);
  const empty = hubRoster[col].findIndex((slot) => !slot);
  return empty >= 0 ? empty : n - 1;
}

function paintSlot(el, entry, { clickable = false } = {}) {
  if (!el) return;
  el.classList.toggle("hub-slot--filled", Boolean(entry));
  el.classList.toggle("hub-slot--pickable", clickable);
  el.replaceChildren();
  if (!entry) {
    if (clickable) {
      const hint = document.createElement("span");
      hint.className = "hub-slot-empty-hint";
      hint.textContent = "+";
      el.append(hint);
    }
    return;
  }

  const img = document.createElement("img");
  img.className = "hub-slot-char";
  img.src = resolveLorusDisplaySrc(entry);
  img.alt = entry.name || "";
  img.width = 120;
  img.height = 120;
  img.draggable = false;
  applySkinPresentation(img, entry.id || entry.src, { hub: true });

  const label = document.createElement("span");
  label.className = "hub-slot-name";
  label.textContent = entry.name || "";

  el.append(img, label);
}

function renderHubSlot(col, index) {
  const el = document.querySelector(
    `.hub-slot[data-roster="hub"][data-col="${col}"][data-slot="${index}"]`
  );
  paintSlot(el, hubRoster[col][index], { clickable: Boolean(slotClickHandler) });
}

export function renderHubRoster() {
  for (const col of ["attaquant", "defenseur"]) {
    for (let i = 0; i < hubSlotCount(col); i++) renderHubSlot(col, i);
  }
  const title = document.getElementById("hub-title");
  const hasAny =
    hubRoster.attaquant.some(Boolean) || hubRoster.defenseur.some(Boolean);
  title?.classList.toggle("hub-title--behind", hasAny);
}

export function renderPartyRosterBoard(onSlotClick) {
  for (const col of ["attaquant", "defenseur"]) {
    for (let i = 0; i < hubSlotCount(col); i++) {
      const el = document.querySelector(
        `.hub-slot[data-roster="party"][data-col="${col}"][data-slot="${i}"]`
      );
      paintSlot(el, hubRoster[col][i], { clickable: true });
      if (el && onSlotClick) {
        el.onclick = () => onSlotClick(col, i);
      }
    }
  }
}

export function clearHubCharacter() {
  hubRoster.attaquant.fill(null);
  hubRoster.defenseur.fill(null);
  saveRosterToStorage();
  renderHubRoster();
}

export function placeHubCharacter({ id, classe, src, name }) {
  if (!src) return;
  const col = hubColumnForClasse(classe);
  removeHubCharacterFromRoster(id);
  const slot = nextHubSlotIndex(col);
  hubRoster[col][slot] = { id: id || src, src, name: name || "", classe };
  saveRosterToStorage();
  renderHubRoster();
}

export function equipRosterSlot(col, index, { id, classe, src, name }) {
  if (!src || index < 0 || index >= hubSlotCount(col)) return;
  removeHubCharacterFromRoster(id);
  hubRoster[col][index] = {
    id: id || src,
    src,
    name: name || "",
    classe: classe || col,
  };
  saveRosterToStorage();
}

export function clearRosterSlot(col, index) {
  if (index < 0 || index >= hubSlotCount(col)) return;
  hubRoster[col][index] = null;
  saveRosterToStorage();
}

export function getRosterCounts() {
  return {
    attaquant: hubRoster.attaquant.filter(Boolean).length,
    defenseur: hubRoster.defenseur.filter(Boolean).length,
  };
}

export function getRosterSnapshot() {
  return {
    attaquant: hubRoster.attaquant.map((e) => (e ? { ...e } : null)),
    defenseur: hubRoster.defenseur.map((e) => (e ? { ...e } : null)),
  };
}

export function initHubRosterUi(onSlotClick) {
  slotClickHandler = onSlotClick;
  document.querySelectorAll('.hub-slot[data-roster="hub"]').forEach((el) => {
    const col = el.dataset.col;
    const index = Number(el.dataset.slot);
    if (!col || Number.isNaN(index)) return;
    el.classList.add("hub-slot--pickable");
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.addEventListener("click", () => onSlotClick?.(col, index));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSlotClick?.(col, index);
      }
    });
  });
  renderHubRoster();
}

export function reloadHubRosterFromStorage() {
  hubRoster.attaquant.fill(null);
  hubRoster.defenseur.fill(null);
  loadRosterFromStorage();
  renderHubRoster();
}

reloadHubRosterFromStorage();