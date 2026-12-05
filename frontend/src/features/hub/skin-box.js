import { isCreatorMode } from "./creator-mode.js";
import { trySpendCurrency, updateHubCurrencyDisplay } from "./currency.js";
import {
  ensureSkinsCatalog,
  getSkinsCatalog,
  isSkinUnlocked,
  unlockSkin,
} from "./lorus-skins.js";
import { playSkinReveal } from "./skin-reveal.js";

const SKIN_BOX_PRICE = 300;
/** Poids relatifs : leur somme peut dépasser 100 %, mais un seul skin gagne. */
const SKIN_WEIGHTS = [
  { id: "herminy-tempete", chance: 0.3 },
  { id: "solaris-lecture", chance: 0.4 },
  { id: "louis-virus-hacker", chance: 0.2 },
  { id: "judas-mecha-leon", chance: 0.2 },
  { id: "gorgia-oracle-astrale", chance: 0.2 },
  { id: "roy-oracle-astral", chance: 0.1 },
  { id: "sanex-archange-celeste", chance: 0.07 },
  { id: "volta-reine-demoniaque", chance: 0.07 },
  { id: "rodeo-sentinelle-lame", chance: 0.2 },
];

let opening = false;
let root = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function lockedSkins() {
  return getSkinsCatalog().filter((skin) => skin?.id && !isSkinUnlocked(skin.id));
}

function pickWeightedSkin() {
  const locked = lockedSkins();
  if (!locked.length) return null;

  const byId = new Map(locked.map((skin) => [skin.id, skin]));
  const weightedLocked = SKIN_WEIGHTS
    .map((entry) => ({ skin: byId.get(entry.id), chance: entry.chance }))
    .filter((entry) => entry.skin);
  if (weightedLocked.length) {
    const total = weightedLocked.reduce((sum, entry) => sum + entry.chance, 0);
    let roll = Math.random() * total;
    for (const entry of weightedLocked) {
      roll -= entry.chance;
      if (roll <= 0) return entry.skin;
    }
  }
  return locked[Math.floor(Math.random() * locked.length)];
}

function ensurePanel() {
  if (root) return root;

  root = document.createElement("article");
  root.className = "skin-box-panel hidden";
  root.id = "skin-box-panel";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "skin-box-title");
  root.innerHTML = `
    <button class="skin-box-panel__backdrop" type="button" aria-label="Fermer"></button>
    <div class="skin-box-panel__sheet">
      <button class="skin-box-panel__close" type="button" aria-label="Fermer">×</button>
      <p class="skin-box-panel__kicker">MODE CRÉATEUR</p>
      <h2 id="skin-box-title">Boîte Skin</h2>
      <p class="skin-box-panel__sub">Un skin garanti</p>
      <button class="skin-box-panel__box" type="button" aria-label="Ouvrir la boîte Skin">
        <span class="skin-box-panel__glow" aria-hidden="true"></span>
        <img src="./images/skin-box.png" alt="" draggable="false" />
      </button>
      <p class="skin-box-panel__hint" id="skin-box-hint">Touche la boîte pour l’ouvrir</p>
      <button class="skin-box-panel__buy" id="skin-box-buy" type="button">Ouvrir · 300 pièces</button>
    </div>
  `;
  document.body.append(root);

  root.querySelector(".skin-box-panel__backdrop")?.addEventListener("click", closeSkinBox);
  root.querySelector(".skin-box-panel__close")?.addEventListener("click", closeSkinBox);
  root.querySelector(".skin-box-panel__box")?.addEventListener("click", () => void openReward());
  root.querySelector("#skin-box-buy")?.addEventListener("click", () => void openReward());
  return root;
}

async function showSkinBox() {
  if (!isCreatorMode()) return;
  await ensureSkinsCatalog({ reload: true });
  const panel = ensurePanel();
  const hasReward = lockedSkins().length > 0;
  const buy = panel.querySelector("#skin-box-buy");
  const hint = panel.querySelector("#skin-box-hint");
  if (buy) {
    buy.disabled = !hasReward;
    buy.textContent = hasReward ? "Ouvrir · 300 pièces" : "Tous les skins sont possédés";
  }
  if (hint) {
    hint.textContent = hasReward ? "Touche la boîte pour l’ouvrir" : "Aucun nouveau skin disponible";
  }
  panel.classList.remove("hidden", "skin-box-panel--opening", "skin-box-panel--burst");
  panel.hidden = false;
}

function closeSkinBox() {
  if (!root || opening) return;
  root.classList.add("hidden");
  root.hidden = true;
}

async function openReward() {
  if (opening || !isCreatorMode()) return;
  const skin = pickWeightedSkin();
  if (!skin) return;
  if (!trySpendCurrency(SKIN_BOX_PRICE)) return;

  opening = true;
  const panel = ensurePanel();
  const buy = panel.querySelector("#skin-box-buy");
  if (buy) buy.disabled = true;
  panel.classList.add("skin-box-panel--opening");
  await wait(900);
  panel.classList.add("skin-box-panel--burst");
  await wait(360);
  panel.classList.add("hidden");
  panel.hidden = true;

  await playSkinReveal({
    name: `${skin.characterName || "Lorus"} · ${skin.name || "Skin"}`,
    src: skin.src,
    pixelSrc: skin.pixelSrc,
    rarity: skin.rarity,
    accent: skin.accent,
    cutout: Boolean(skin.cutout),
    animation: skin.animation,
  });
  unlockSkin(skin.id);
  updateHubCurrencyDisplay();
  opening = false;
}

export function initSkinBoxUi() {
  ensurePanel();
  document.getElementById("btn-creator-skin-box")?.addEventListener("click", () => {
    void showSkinBox();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && root && !root.hidden) closeSkinBox();
  });
}
