import { isLorusUnlocked } from "./unlocks.js";
import { getCatalogPersos, loadPersosCatalog, mergeLorusCharacters } from "../lorus/lorus-catalog.js";

let sheetEl = null;
let listEl = null;
let titleEl = null;
let onPick = null;

function ensureUi() {
  if (sheetEl) return;
  sheetEl = document.getElementById("lorus-equip-picker");
  listEl = document.getElementById("lorus-equip-list");
  titleEl = document.getElementById("lorus-equip-title");
  document.getElementById("lorus-equip-close")?.addEventListener("click", closeLorusEquipPicker);
  document.getElementById("lorus-equip-backdrop")?.addEventListener("click", closeLorusEquipPicker);
  document.getElementById("lorus-equip-clear")?.addEventListener("click", () => {
    onPick?.(null);
    closeLorusEquipPicker();
  });
}

function claseLabel(classe) {
  return classe === "defenseur" ? "défenseur" : "attaquant";
}

export function closeLorusEquipPicker() {
  ensureUi();
  sheetEl?.classList.add("hidden");
  if (sheetEl) sheetEl.hidden = true;
  onPick = null;
}

export async function openLorusEquipPicker({ col, slotIndex, onChoose } = {}) {
  ensureUi();
  if (!sheetEl || !listEl) return;
  await loadPersosCatalog();
  const classe = col === "defenseur" ? "defenseur" : "attaquant";
  const catalog = getCatalogPersos();
  const chars = mergeLorusCharacters().filter((ch) => {
    const lorusId = ch.id || ch.src;
    const idx = catalog.findIndex((p) => (p.id || p.src) === lorusId);
    if (!isLorusUnlocked(lorusId, idx)) return false;
    return ch.classe === classe;
  });

  onPick = onChoose;
  if (titleEl) {
    titleEl.textContent = `Choisir un ${claseLabel(classe)} (case ${slotIndex + 1})`;
  }
  listEl.replaceChildren();

  if (!chars.length) {
    const p = document.createElement("p");
    p.className = "lorus-equip-empty";
    p.textContent = `Aucun Lorus ${claseLabel(classe)} débloqué.`;
    listEl.append(p);
  } else {
    for (const ch of chars) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lorus-equip-card";
      const img = document.createElement("img");
      img.src = ch.pixelSrc || ch.src;
      img.alt = "";
      img.width = 72;
      img.height = 72;
      if (ch.pixelSrc) img.classList.add("lorus-equip-card__img--pixel");
      const name = document.createElement("span");
      name.className = "lorus-equip-card__name";
      name.textContent = ch.name || "Lorus";
      btn.append(img, name);
      btn.addEventListener("click", () => {
        onChoose?.({
          id: ch.id || ch.src,
          classe: ch.classe,
          src: ch.src,
          name: ch.name || "",
        });
        closeLorusEquipPicker();
      });
      listEl.append(btn);
    }
  }

  sheetEl.classList.remove("hidden");
  sheetEl.hidden = false;
}