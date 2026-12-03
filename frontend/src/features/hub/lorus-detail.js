import { createCurrencyIconEl, getCurrency, trySpendCurrency, updateHubCurrencyDisplay } from "./currency.js";
import { placeHubCharacter } from "./roster.js";
import {
  bumpLorusLevel,
  getLorusLevel,
  getLorusUpgradeCost,
  LORUS_MAX_LEVEL,
} from "./lorus-levels.js";
import { lorusRarityLabel, getLorusRarity } from "./lorus-rarity.js";
import { formatPortee, formatStatDisplay, getPersoStatsAtLevel } from "./lorus-stats.js";

let panelEl = null;
let currentChar = null;
let currentUnlocked = true;
let onAfterEquip = null;

function ensurePanel() {
  panelEl = document.getElementById("lorus-detail-panel");
}

function claseLabel(classe) {
  return classe === "defenseur" ? "Défenseur" : "Attaquant";
}

function syncProgressUi(level) {
  const dots = panelEl?.querySelectorAll("[data-lorus-level-dot]") ?? [];
  dots.forEach((dot) => {
    const step = Number(dot.dataset.lorusLevelDot);
    dot.classList.toggle("lorus-detail-progress__dot--on", step <= level);
    dot.classList.toggle("lorus-detail-progress__dot--current", step === level);
  });

  const fill = document.getElementById("lorus-detail-progress-fill");
  if (fill) {
    const pct = (level / LORUS_MAX_LEVEL) * 100;
    fill.style.width = `${pct}%`;
  }
}

function ultraDescription(ch) {
  return (ch?.ultraDesc || "").trim();
}

function syncUltraDisplayUi() {
  const row = document.getElementById("lorus-detail-ultra-row");
  const valueEl = document.getElementById("lorus-detail-ultra");
  const descEl = document.getElementById("lorus-detail-ultra-desc");
  const desc = ultraDescription(currentChar);
  const hasDesc = Boolean(desc);

  row?.classList.toggle("lorus-detail-stat--ultra-has-desc", hasDesc);
  row?.classList.toggle("lorus-detail-stat--ultra-text", hasDesc);
  if (valueEl) {
    valueEl.hidden = hasDesc;
  }
  if (descEl) {
    descEl.textContent = desc;
    descEl.hidden = !hasDesc;
    descEl.classList.toggle("hidden", !hasDesc);
  }
}

function syncStatsUi(level) {
  if (!currentChar) return;
  const stats = getPersoStatsAtLevel(currentChar, level);
  const shown = formatStatDisplay(currentChar, stats);
  const pvEl = document.getElementById("lorus-detail-pv");
  const degatEl = document.getElementById("lorus-detail-degat");
  const porteeEl = document.getElementById("lorus-detail-portee");
  const ultraEl = document.getElementById("lorus-detail-ultra");
  if (pvEl) pvEl.textContent = shown.pv;
  if (degatEl) degatEl.textContent = shown.degat;
  if (porteeEl) {
    const porteeKey = currentChar.portee || "";
    porteeEl.textContent = formatPortee(currentChar);
    porteeEl.dataset.portee = porteeKey;
  }
  if (ultraEl) ultraEl.textContent = shown.ultra;
  syncUltraDisplayUi();
}

function syncLockedUi() {
  const locked = !currentUnlocked;
  const equip = document.getElementById("lorus-detail-equip");
  const upgrade = document.getElementById("lorus-detail-upgrade");
  const hint = document.getElementById("lorus-detail-locked-hint");
  const foot = document.querySelector(".lorus-detail-foot");

  panelEl?.classList.toggle("lorus-detail-panel--locked", locked);
  if (equip) {
    equip.disabled = locked;
    equip.hidden = locked;
  }
  if (upgrade) {
    upgrade.disabled = locked;
    upgrade.hidden = locked;
  }
  if (foot) foot.hidden = locked;
  if (hint) {
    hint.hidden = !locked;
    hint.classList.toggle("hidden", !locked);
  }
}

function syncUpgradeButton(level) {
  if (!currentUnlocked) return;
  const btn = document.getElementById("lorus-detail-upgrade");
  const costEl = document.getElementById("lorus-detail-upgrade-cost");
  if (!btn || !costEl) return;

  const cost = getLorusUpgradeCost(level);
  if (cost == null) {
    btn.disabled = true;
    costEl.textContent = "Max";
    btn.setAttribute("aria-label", "Niveau maximum atteint");
    return;
  }

  costEl.textContent = String(cost);
  const afford = getCurrency() >= cost;
  btn.disabled = !afford;
  btn.setAttribute(
    "aria-label",
    afford
      ? `Monter de niveau pour ${cost} pièces`
      : `Il manque des pièces (${cost} requis)`,
  );
}

function refreshDetailUi() {
  if (!currentChar) return;
  const id = currentChar.id || currentChar.src;
  const level = currentUnlocked ? getLorusLevel(id) : 1;
  const displayLevel = level;
  syncProgressUi(displayLevel);
  syncStatsUi(displayLevel);
  syncUpgradeButton(displayLevel);
  syncLockedUi();
}

export function closeLorusDetail() {
  ensurePanel();
  if (!panelEl) return;
  panelEl.classList.add("hidden");
  panelEl.hidden = true;
  document.body.classList.remove("lorus-detail-open");
  currentChar = null;
  currentUnlocked = true;
}

export function openLorusDetail(ch, { unlocked = true } = {}) {
  ensurePanel();
  if (!panelEl || !ch) return;
  currentChar = ch;
  currentUnlocked = unlocked;

  const id = ch.id || ch.src;
  const level = unlocked ? getLorusLevel(id) : 1;

  const img = document.getElementById("lorus-detail-hero");
  const nameEl = document.getElementById("lorus-detail-name");
  const classeEl = document.getElementById("lorus-detail-classe");
  const rarityEl = document.getElementById("lorus-detail-rarity");
  const loreEl = document.getElementById("lorus-detail-lore");

  if (img) {
    img.src = ch.src || ch.pixelSrc || "";
    img.classList.toggle("lorus-detail-hero--pixel", Boolean(ch.pixelSrc && img.src === ch.pixelSrc));
  }
  if (nameEl) nameEl.textContent = ch.name || "Lorus";
  if (classeEl) classeEl.textContent = claseLabel(ch.classe);
  if (rarityEl) {
    const r = getLorusRarity(ch);
    rarityEl.textContent = lorusRarityLabel(ch);
    rarityEl.dataset.lorusRarity = r;
    rarityEl.hidden = !r || r === "epic";
  }
  if (loreEl) {
    const text = (ch.lore || "").trim();
    loreEl.textContent = text;
    loreEl.hidden = !text;
  }

  updateHubCurrencyDisplay();
  syncProgressUi(level);
  syncStatsUi(level);
  syncUpgradeButton(level);
  syncLockedUi();

  panelEl.classList.remove("hidden");
  panelEl.hidden = false;
  document.body.classList.add("lorus-detail-open");
  if (unlocked) document.getElementById("lorus-detail-equip")?.focus();
  else document.getElementById("lorus-detail-close")?.focus();
}

function onEquip() {
  if (!currentUnlocked || !currentChar?.src) return;
  placeHubCharacter({
    id: currentChar.id || currentChar.src,
    classe: currentChar.classe,
    src: currentChar.src,
    name: currentChar.name || "",
  });
  closeLorusDetail();
  onAfterEquip?.();
}

function onUpgrade() {
  if (!currentUnlocked || !currentChar) return;
  const id = currentChar.id || currentChar.src;
  const level = getLorusLevel(id);
  const cost = getLorusUpgradeCost(level);
  if (cost == null) return;
  if (!trySpendCurrency(cost)) return;
  bumpLorusLevel(id);
  updateHubCurrencyDisplay();
  refreshDetailUi();
}

export function initLorusDetailUi({ onAfterEquip: afterEquip } = {}) {
  onAfterEquip = afterEquip ?? null;
  ensurePanel();
  document.getElementById("lorus-detail-close")?.addEventListener("click", closeLorusDetail);
  document.getElementById("lorus-detail-backdrop")?.addEventListener("click", closeLorusDetail);
  document.getElementById("lorus-detail-equip")?.addEventListener("click", onEquip);
  document.getElementById("lorus-detail-upgrade")?.addEventListener("click", onUpgrade);

  const upgradeBtn = document.getElementById("lorus-detail-upgrade");
  if (upgradeBtn && !upgradeBtn.querySelector(".hub-currency-icon")) {
    upgradeBtn.prepend(createCurrencyIconEl({ small: true }));
  }
}