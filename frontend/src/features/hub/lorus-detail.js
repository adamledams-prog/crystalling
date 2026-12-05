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
import {
  applySkinAccentToElement,
  applySkinPresentation,
  canChangeLorusSkins,
  getEquippedSkinForCharacter,
  getSkinById,
  canonicalCharacterId,
  isEquippedSkin,
  ensureSkinsCatalog,
  getSkinsForCharacter,
  getUnlockedSkinsForCharacter,
  isSkinUnlocked,
  resolveLorusDisplaySrc,
  setEquippedSkin,
  skinUsesCutout,
} from "./lorus-skins.js";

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

function paintDetailHero() {
  const img = document.getElementById("lorus-detail-hero");
  if (!img || !currentChar) return;
  const characterId = canonicalCharacterId(currentChar);
  const src = resolveLorusDisplaySrc(currentChar);
  const skin = getEquippedSkinForCharacter(characterId);
  img.src = src;
  const basePixel = Boolean(currentChar.pixelSrc && src === currentChar.pixelSrc);
  const skinPixel = Boolean(skin?.pixelSrc && src === skin.pixelSrc);
  img.classList.toggle("lorus-detail-hero--pixel", skin ? skinPixel : basePixel);
  img.classList.remove(
    "lorus-skin-anim--reading",
    "lorus-skin-anim--hacker",
    "lorus-skin-anim--descend",
    "lorus-skin-anim--shadow",
    "lorus-skin-anim--look",
    "lorus-skin-anim--blade",
    "lorus-skin-anim--mecha",
    "lorus-skin-anim--thunder",
    "lorus-skin-anim--astral",
    "lorus-skin-anim--demon",
    "lorus-skin-anim--angel",
  );
  if (skin?.animation === "reading") img.classList.add("lorus-skin-anim--reading");
  if (skin?.animation === "hacker") img.classList.add("lorus-skin-anim--hacker");
  if (skin?.animation === "shadow") img.classList.add("lorus-skin-anim--shadow");
  if (skin?.animation === "look") img.classList.add("lorus-skin-anim--look");
  if (skin?.animation === "blade") img.classList.add("lorus-skin-anim--blade");
  if (skin?.animation === "mecha") img.classList.add("lorus-skin-anim--mecha");
  if (skin?.animation === "thunder") img.classList.add("lorus-skin-anim--thunder");
  if (skin?.animation === "astral") img.classList.add("lorus-skin-anim--astral");
  if (skin?.animation === "demon") img.classList.add("lorus-skin-anim--demon");
  if (skin?.animation === "angel") img.classList.add("lorus-skin-anim--angel");
  if (skin?.animation === "descend") {
    img.classList.remove("lorus-skin-anim--descend");
    void img.offsetWidth;
    img.classList.add("lorus-skin-anim--descend");
  }
  applySkinPresentation(img, characterId);
  const main = img.closest(".lorus-detail-main");
  if (main) {
    if (skin?.accent) main.dataset.skinAccent = skin.accent;
    else delete main.dataset.skinAccent;
  }
}

function renderSkinChoices() {
  const wrap = document.getElementById("lorus-detail-skins");
  const choices = document.getElementById("lorus-detail-skins-choices");
  if (!wrap || !choices || !currentChar) return;

  choices.replaceChildren();
  const characterId = canonicalCharacterId(currentChar);
  const catalogSkins = getSkinsForCharacter(characterId);
  const unlockedSkins = getUnlockedSkinsForCharacter(characterId);
  const creatorAll = canChangeLorusSkins();
  const hasPicker = creatorAll ? catalogSkins.length > 0 : unlockedSkins.length > 0;

  wrap.classList.toggle("hidden", !hasPicker);
  wrap.hidden = !hasPicker;
  if (!hasPicker) return;

  const addChoice = (label, skinId, thumbSrc, { unlocked = true } = {}) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lorus-detail-skin-opt";
    const active = isEquippedSkin(characterId, skinId || "");
    btn.classList.toggle("lorus-detail-skin-opt--active", active);
    btn.classList.toggle("lorus-detail-skin-opt--locked", Boolean(skinId && !unlocked));
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    btn.disabled = Boolean(skinId && !unlocked);

    const frame = document.createElement("div");
    frame.className = "lorus-detail-skin-opt__frame";

    const im = document.createElement("img");
    im.src = thumbSrc;
    im.alt = "";
    im.width = 64;
    im.height = 64;
    im.draggable = false;
    const skinMeta = skinId ? getSkinById(skinId) : null;
    if (skinMeta) {
      applySkinAccentToElement(im, skinMeta);
      im.classList.toggle("lorus-skin-cutout", skinUsesCutout(skinMeta));
    }
    frame.append(im);
    if (skinId && !unlocked) {
      const lock = document.createElement("span");
      lock.className = "lorus-detail-skin-opt__lock";
      lock.setAttribute("aria-hidden", "true");
      lock.textContent = "🔒";
      frame.append(lock);
    }

    const lab = document.createElement("span");
    lab.textContent = label;

    const equipHint = skinId
      ? unlocked
        ? active
          ? "Équipé"
          : `Équiper ${label}`
        : `${label} — non débloqué`
      : active
        ? "Apparence classique équipée"
        : "Équiper l’apparence classique";
    btn.setAttribute("aria-label", equipHint);

    btn.append(frame, lab);
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (skinId && !unlocked) return;
      const ok = setEquippedSkin(characterId, skinId || null);
      if (!ok && skinId) btn.classList.add("lorus-detail-skin-opt--denied");
      renderSkinChoices();
      paintDetailHero();
      if (!ok && skinId) {
        window.setTimeout(() => btn.classList.remove("lorus-detail-skin-opt--denied"), 450);
      }
    });
    choices.append(btn);
  };

  addChoice("Normal", "", currentChar.pixelSrc || currentChar.src || "", { unlocked: true });

  if (creatorAll) {
    for (const skin of catalogSkins) {
      addChoice(skin.name || "Skin", skin.id, skin.pixelSrc || skin.src || "", {
        unlocked: isSkinUnlocked(skin.id),
      });
    }
    return;
  }

  for (const skin of unlockedSkins) {
    addChoice(skin.name || "Skin", skin.id, skin.pixelSrc || skin.src || "", { unlocked: true });
  }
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
  paintDetailHero();
  renderSkinChoices();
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

export async function openLorusDetail(ch, { unlocked = true } = {}) {
  ensurePanel();
  if (!panelEl || !ch) return;
  await ensureSkinsCatalog();
  currentChar = ch;
  currentUnlocked = unlocked;

  const id = ch.id || ch.src;
  const level = unlocked ? getLorusLevel(id) : 1;

  const nameEl = document.getElementById("lorus-detail-name");
  const classeEl = document.getElementById("lorus-detail-classe");
  const rarityEl = document.getElementById("lorus-detail-rarity");
  const loreEl = document.getElementById("lorus-detail-lore");

  paintDetailHero();
  renderSkinChoices();
  syncLockedUi();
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
    pixelSrc: currentChar.pixelSrc,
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

  let skinUiSync = false;
  window.addEventListener("guerre-lorus-skin-change", () => {
    if (!currentChar || skinUiSync) return;
    skinUiSync = true;
    renderSkinChoices();
    paintDetailHero();
    skinUiSync = false;
  });
}