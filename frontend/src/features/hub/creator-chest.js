/**
 * Coffre (mode créateur) : 3 à 6 objets par ouverture.
 * Chaque objet = tirages indépendants (pièces, carte, Lorus, Dromax).
 * Dromax par boîte : 4 tirages indép. — 40%→150, 20%→300, 15%→375, 7%→750.
 */
import { isCreatorMode } from "./creator-mode.js";
import { addCurrency, updateHubCurrencyDisplay, createCurrencyIconEl } from "./currency.js";
import {
  isBattleCardUnlocked,
  isLorusUnlocked,
  unlockBattleCard,
  unlockLorus,
} from "./unlocks.js";
import { loadPersosCatalog, getCatalogPersos } from "../lorus/lorus-catalog.js";
import { refreshProfileUnlocks } from "../profile/profile.js";
import { playCardKeyReveal, isCardKeyRevealPlaying } from "./card-key-reveal.js";
import { playMegaLorusReveal, isMegaLorusRevealPlaying } from "./mega-lorus-reveal.js";
import {
  canUnlockFromChestOrDromax,
  getLorusRarity,
  LORUS_RARITY_FR,
} from "./lorus-rarity.js";
import { playChestChargeRumble, playChestOpenSting } from "../../audio/launch-fanfare.js";
import { addDromax, refreshDromaxUi } from "./dromax.js";

const CARDS_URL = "./images/profile/battle-cards.json";
const CHARGE_MS = 340;
const OPEN_MS = 1380;
const LOOT_BG_DELAY_MS = 380;
const SHAKE_AT_MS = 400;
const PANEL_ENTER_MS = 620;
const CHEST_ITEMS_MIN = 3;
const CHEST_ITEMS_MAX = 6;

let battleCardsCache = null;
/** @type {{ id: number, view: ChestRewardView, revealDone?: boolean }[]} */
let rewardQueue = [];
let rewardIndex = 0;
let chestOpening = false;
let chestRevealBusy = false;
let chestShowingRecap = false;
let giftAutoMode = false;
/** Ouvertures restantes après un code cadeau (sans bouton Boîte). */
let giftOpensRemaining = 0;

function canUseCreatorChest() {
  return isCreatorMode();
}

function canOpenChestPanel() {
  return isCreatorMode() || giftAutoMode;
}

/** @typedef {{ kind: 'coins', amount: number } | { kind: 'dromax', amount: number } | { kind: 'card', card: object } | { kind: 'lorus', perso: object }} ChestRewardView */

/** Chaque ligne = tirage indépendant par boîte (montants = ancien / 1,5, ex. 200 → 150). */
const CHEST_DROMAX_TIERS = [
  { chance: 0.4, amount: 150 },
  { chance: 0.2, amount: 300 },
  { chance: 0.15, amount: 375 },
  { chance: 0.07, amount: 750 },
];

/** @returns {ChestRewardView[]} */
function rollChestDromaxViews() {
  /** @type {ChestRewardView[]} */
  const views = [];
  for (const tier of CHEST_DROMAX_TIERS) {
    if (Math.random() < tier.chance) views.push({ kind: "dromax", amount: tier.amount });
  }
  return views;
}

async function loadBattleCards() {
  if (battleCardsCache?.length) return battleCardsCache;
  try {
    const res = await fetch(`${CARDS_URL}?t=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) return [];
    const data = await res.json();
    battleCardsCache = Array.isArray(data) ? data : [];
  } catch {
    battleCardsCache = [];
  }
  return battleCardsCache;
}

function pickRandomFrom(array) {
  if (!array.length) return null;
  return array[Math.floor(Math.random() * array.length)];
}

async function tryGrantBattleCard() {
  const cards = await loadBattleCards();
  const locked = cards.filter((c, i) => !isBattleCardUnlocked(c.id, i));
  const pick = pickRandomFrom(locked);
  if (!pick) return null;
  unlockBattleCard(pick.id);
  refreshProfileUnlocks();
  return pick;
}

async function tryGrantLorus() {
  await loadPersosCatalog();
  const catalog = getCatalogPersos();
  const locked = catalog.filter(
    (p, i) => canUnlockFromChestOrDromax(p) && !isLorusUnlocked(p.id, i),
  );
  const pick = pickRandomFrom(locked);
  if (!pick) return null;
  unlockLorus(pick.id);
  refreshProfileUnlocks();
  return pick;
}

/** Un objet du coffre : chaque ligne réussie = un écran séparé. */
async function rollOneChestItem() {
  /** @type {ChestRewardView[]} */
  const views = [];

  if (Math.random() < 0.5) views.push({ kind: "coins", amount: 30 });
  if (Math.random() < 0.4) views.push({ kind: "coins", amount: 40 });
  if (Math.random() < 0.1) views.push({ kind: "coins", amount: 60 });

  if (Math.random() < 0.2) {
    const card = await tryGrantBattleCard();
    if (card) views.push({ kind: "card", card });
    else views.push({ kind: "coins", amount: 60 });
  }

  if (Math.random() < 0.02) {
    const perso = await tryGrantLorus();
    if (perso) views.push({ kind: "lorus", perso });
    else views.push({ kind: "coins", amount: 500 });
  }

  if (!views.length) views.push({ kind: "coins", amount: 30 });

  for (const view of views) {
    if (view.kind === "coins") addCurrency(view.amount);
  }
  return views;
}

function randomChestItemCount() {
  const span = CHEST_ITEMS_MAX - CHEST_ITEMS_MIN + 1;
  return CHEST_ITEMS_MIN + Math.floor(Math.random() * span);
}

/** @returns {Promise<{ id: number, view: ChestRewardView }[]>} */
export async function rollCreatorChestLoot() {
  const count = randomChestItemCount();
  const won = [];
  let seq = 0;
  for (let i = 0; i < count; i++) {
    const views = await rollOneChestItem();
    for (const view of views) {
      seq += 1;
      won.push({ id: seq, view });
    }
  }
  const dromaxViews = rollChestDromaxViews();
  for (const view of dromaxViews) {
    addDromax(view.amount);
    seq += 1;
    won.push({ id: seq, view });
  }
  updateHubCurrencyDisplay();
  refreshDromaxUi();
  return won;
}

function el(id) {
  return document.getElementById(id);
}

function resolveImageSrc(path) {
  if (!path) return "";
  try {
    return new URL(path, window.location.href).href;
  } catch {
    return path;
  }
}

async function playShopStyleReveal(view) {
  if (view.kind === "card") {
    const c = view.card;
    await playCardKeyReveal({
      title: c.title,
      subtitle: c.subtitle,
      image: c.image,
      accent: c.accent,
      rarity: c.rarity,
    });
    return;
  }
  if (view.kind === "lorus") {
    const p = view.perso;
    const rarityLabel = LORUS_RARITY_FR[getLorusRarity(p)] || "Épique";
    await playMegaLorusReveal({
      id: p.id,
      name: p.name,
      src: p.src,
      pixelSrc: p.pixelSrc,
      classe: p.classe,
      badge: rarityLabel.toUpperCase(),
    });
  }
}

function renderRewardView(target, view) {
  if (!target) return;
  target.replaceChildren();
  if (!view) return;
  if (view.kind === "coins") {
    const line = document.createElement("span");
    line.className = "creator-chest-fs__reward-line creator-chest-fs__reward-line--spawn";
    const amount = document.createElement("span");
    amount.className = "creator-chest-fs__reward-amount";
    amount.textContent = String(view.amount);
    const coin = createCurrencyIconEl({ extraClass: "creator-chest-fs__coin" });
    coin.classList.add("creator-chest-fs__coin--spawn");
    line.append(amount, coin);
    target.append(line);
    return;
  }
  if (view.kind === "dromax") {
    const line = document.createElement("span");
    line.className =
      "creator-chest-fs__reward-line creator-chest-fs__reward-line--dromax creator-chest-fs__reward-line--spawn";
    const amount = document.createElement("span");
    amount.className = "creator-chest-fs__reward-amount creator-chest-fs__reward-amount--dromax";
    amount.textContent = String(view.amount);
    const chip = document.createElement("span");
    chip.className = "creator-chest-fs__dromax-chip";
    chip.textContent = "Dromax";
    line.append(amount, chip);
    target.append(line);
    return;
  }
  if (view.kind === "card") {
    const wrap = document.createElement("div");
    wrap.className = "creator-chest-fs__card-preview";
    const img = document.createElement("img");
    img.className = "creator-chest-fs__card-img";
    img.src = resolveImageSrc(view.card?.image || "");
    img.alt = "";
    img.decoding = "async";
    img.draggable = false;
    wrap.append(img);
    target.append(wrap);
    return;
  }
  if (view.kind === "lorus") {
    const wrap = document.createElement("div");
    wrap.className = "creator-chest-fs__lorus-preview";
    const img = document.createElement("img");
    img.className = "creator-chest-fs__lorus-img";
    const ch = view.perso;
    img.src = resolveImageSrc(ch?.src || ch?.pixelSrc || "");
    img.alt = "";
    img.width = 280;
    img.height = 280;
    img.draggable = false;
    wrap.append(img);
    target.append(wrap);
  }
}

function setLootMulticolorBg(active, { surge = false } = {}) {
  const panel = el("creator-chest-panel");
  panel?.classList.toggle("creator-chest-fs--loot-bg", active);
  if (active) panel?.classList.toggle("creator-chest-fs--loot-bg-surging", surge);
  else panel?.classList.remove("creator-chest-fs--loot-bg-surging");
}

function waitMs(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function clearOpenFx() {
  el("creator-chest-open-particles")?.replaceChildren();
  el("creator-chest-loot-rise")?.replaceChildren();
  el("creator-chest-open-hint")?.classList.remove("creator-chest-fs__open-hint--hide");
  el("creator-chest-panel")?.classList.remove(
    "creator-chest-fs--open-shake",
    "creator-chest-fs--loot-bg-surging",
    "creator-chest-fs--enter",
    "creator-chest-fs--enter-on"
  );
}

function burstOpenParticles({ append = false, count = 26, delayBase = 0.34, spread = 185 } = {}) {
  const host = el("creator-chest-open-particles");
  if (!host) return;
  if (!append) host.replaceChildren();
  const colors = ["#ffe566", "#7ee8ff", "#ffffff", "#ffb347", "#e8c547"];
  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    p.className = "creator-chest-fs__particle";
    const angleDeg = (360 / count) * i + (Math.random() - 0.5) * 32;
    const rad = (angleDeg * Math.PI) / 180;
    const dist = 80 + Math.random() * spread;
    const lift = 35 + Math.random() * 70;
    p.style.setProperty("--px", `${Math.cos(rad) * dist}px`);
    p.style.setProperty("--py", `${Math.sin(rad) * dist - lift}px`);
    p.style.setProperty("--delay", `${delayBase + Math.random() * 0.12}s`);
    p.style.setProperty("--dur", `${0.5 + Math.random() * 0.32}s`);
    p.style.setProperty("--size", `${4 + Math.random() * 9}px`);
    p.style.background = colors[i % colors.length];
    host.append(p);
  }
}

function burstRisingLoot() {
  const host = el("creator-chest-loot-rise");
  if (!host) return;
  host.replaceChildren();
  const count = 14;
  for (let i = 0; i < count; i++) {
    const w = document.createElement("span");
    w.className = "creator-chest-fs__loot-wisp";
    const x = (Math.random() - 0.5) * 120;
    const h = 28 + Math.random() * 42;
    w.style.setProperty("--x", `${x}px`);
    w.style.setProperty("--h", `${h}px`);
    w.style.setProperty("--delay", `${0.36 + Math.random() * 0.18}s`);
    w.style.setProperty("--dur", `${0.7 + Math.random() * 0.4}s`);
    host.append(w);
  }
}

function resetChestVisual() {
  const hit = el("creator-chest-tap");
  const img = el("creator-chest-img");
  const chestStage = el("creator-chest-stage-chest");
  hit?.classList.remove(
    "creator-chest-fs__chest-hit--rise",
    "creator-chest-fs__chest-hit--open",
    "creator-chest-fs__chest-hit--charge"
  );
  chestStage?.classList.remove("creator-chest-fs__stage--opening", "creator-chest-fs__stage--charge");
  clearOpenFx();
  if (hit) hit.disabled = false;
  if (img) {
    img.style.animation = "";
    img.style.filter = "";
  }
}

function showChestStage() {
  const chestStage = el("creator-chest-stage-chest");
  const rewardsStage = el("creator-chest-stage-rewards");
  hideRecapStage();
  setLootMulticolorBg(false);
  clearOpenFx();
  chestStage?.classList.remove("hidden");
  if (chestStage) chestStage.hidden = false;
  rewardsStage?.classList.add("hidden");
  if (rewardsStage) rewardsStage.hidden = true;
  resetChestVisual();
}

function hideRecapStage() {
  const recapStage = el("creator-chest-stage-recap");
  recapStage?.classList.add("hidden");
  if (recapStage) recapStage.hidden = true;
  chestShowingRecap = false;
}

function showRewardStage() {
  const chestStage = el("creator-chest-stage-chest");
  const rewardsStage = el("creator-chest-stage-rewards");
  hideRecapStage();
  setLootMulticolorBg(true);
  chestStage?.classList.add("hidden");
  if (chestStage) chestStage.hidden = true;
  rewardsStage?.classList.remove("hidden");
  if (rewardsStage) rewardsStage.hidden = false;
  rewardsStage?.classList.add("creator-chest-fs__stage--rewards-enter");
  window.setTimeout(() => {
    rewardsStage?.classList.remove("creator-chest-fs__stage--rewards-enter");
  }, 720);
}

/** Récap : cartes / Lorus inchangés, toutes les pièces fusionnées en une entrée. */
function buildRecapViews() {
  /** @type {ChestRewardView[]} */
  const views = [];
  let coinsTotal = 0;
  let dromaxTotal = 0;
  for (const entry of rewardQueue) {
    const view = entry.view;
    if (view.kind === "coins") coinsTotal += view.amount;
    else if (view.kind === "dromax") dromaxTotal += view.amount;
    else views.push(view);
  }
  if (coinsTotal > 0) views.push({ kind: "coins", amount: coinsTotal });
  if (dromaxTotal > 0) views.push({ kind: "dromax", amount: dromaxTotal });
  return views;
}

function renderRecapList() {
  const list = el("creator-chest-recap-list");
  if (!list) return;
  list.replaceChildren();
  buildRecapViews().forEach((view, i) => {
    const li = document.createElement("li");
    li.className = "creator-chest-fs__recap-item creator-chest-fs__recap-item--pop";
    li.style.animationDelay = `${i * 0.07}s`;
    const inner = document.createElement("div");
    inner.className = "creator-chest-fs__recap-item-inner";
    renderRewardView(inner, view);
    li.append(inner);
    list.append(li);
  });
}

function showRecapStage() {
  const rewardsStage = el("creator-chest-stage-rewards");
  const recapStage = el("creator-chest-stage-recap");
  setLootMulticolorBg(true);
  rewardsStage?.classList.add("hidden");
  if (rewardsStage) rewardsStage.hidden = true;
  recapStage?.classList.remove("hidden");
  if (recapStage) recapStage.hidden = false;
  chestShowingRecap = true;
  renderRecapList();
}

function updateRemainCounter() {
  const remainEl = el("creator-chest-remain");
  if (!remainEl) return;
  const left = Math.max(0, rewardQueue.length - rewardIndex);
  remainEl.textContent = `Objets restants : ${left}`;
}

async function showCurrentReward() {
  const textEl = el("creator-chest-reward-text");
  if (!textEl) return;
  const entry = rewardQueue[rewardIndex];
  if (!entry) return;

  updateRemainCounter();

  const needsReveal =
    (entry.view.kind === "card" || entry.view.kind === "lorus") && !entry.revealDone;
  if (needsReveal) {
    chestRevealBusy = true;
    const rewardsStage = el("creator-chest-stage-rewards");
    rewardsStage?.classList.add("creator-chest-fs__stage--reveal-pending");
    textEl.replaceChildren();
    try {
      await playShopStyleReveal(entry.view);
      entry.revealDone = true;
    } finally {
      chestRevealBusy = false;
      rewardsStage?.classList.remove("creator-chest-fs__stage--reveal-pending");
    }
    renderRewardView(textEl, entry.view);
    textEl.style.animation = "none";
    void textEl.offsetWidth;
    textEl.style.animation = "";
    return;
  }

  renderRewardView(textEl, entry.view);
  textEl.style.animation = "none";
  void textEl.offsetWidth;
  textEl.style.animation = "";
}

function startRewardSequence(won) {
  rewardQueue = won.map((row) => ({ ...row, revealDone: false }));
  rewardIndex = 0;
  showRewardStage();
  void showCurrentReward();
}

function openChestPanel({ skipEnter = false } = {}) {
  if (!canOpenChestPanel()) return;
  const panel = el("creator-chest-panel");
  panel?.classList.remove("hidden", "creator-chest-fs--enter", "creator-chest-fs--enter-on");
  if (panel) panel.hidden = false;
  document.body.classList.add("creator-chest-open");
  rewardQueue = [];
  rewardIndex = 0;
  chestOpening = false;
  showChestStage();
  if (skipEnter) return;
  panel?.classList.add("creator-chest-fs--enter");
  requestAnimationFrame(() => {
    panel?.classList.add("creator-chest-fs--enter-on");
  });
  window.setTimeout(() => {
    panel?.classList.remove("creator-chest-fs--enter", "creator-chest-fs--enter-on");
  }, PANEL_ENTER_MS);
}

function ensureChestPanelClosed() {
  const panel = el("creator-chest-panel");
  if (!panel) return;
  panel.classList.add("hidden");
  panel.hidden = true;
  document.body.classList.remove("creator-chest-open");
  chestOpening = false;
  chestShowingRecap = false;
  giftAutoMode = false;
  giftOpensRemaining = 0;
  document.body.classList.remove("creator-chest-auto-open");
  hideRecapStage();
  setLootMulticolorBg(false);
  resetChestVisual();
}

function closeChestPanel() {
  ensureChestPanelClosed();
  el("btn-creator-chest")?.focus();
}

function chainNextGiftChestIfNeeded() {
  if (!giftAutoMode || giftOpensRemaining <= 0) return false;
  hideRecapStage();
  setLootMulticolorBg(false);
  showChestStage();
  resetChestVisual();
  chestOpening = false;
  window.setTimeout(() => void performChestOpen({ fromAutoGift: true }), 280);
  return true;
}

function advanceReward() {
  if (chestRevealBusy || isCardKeyRevealPlaying() || isMegaLorusRevealPlaying()) return;
  if (chestShowingRecap) {
    if (chainNextGiftChestIfNeeded()) return;
    giftAutoMode = false;
    giftOpensRemaining = 0;
    document.body.classList.remove("creator-chest-auto-open");
    closeChestPanel();
    return;
  }
  if (rewardIndex < rewardQueue.length - 1) {
    rewardIndex += 1;
    void showCurrentReward();
    return;
  }
  showRecapStage();
}

function pulseChestOpen() {
  try {
    navigator.vibrate?.([18, 40, 28]);
  } catch {
    /* ignore */
  }
}

async function performChestOpen({ fromAutoGift = false, rollLoot = rollCreatorChestLoot } = {}) {
  if (chestOpening) return;
  if (fromAutoGift) {
    if (giftOpensRemaining <= 0) return;
    giftOpensRemaining -= 1;
  } else if (!isCreatorMode()) {
    return;
  }

  const panel = el("creator-chest-panel");
  if (panel?.hidden) {
    if (fromAutoGift) giftAutoMode = true;
    openChestPanel();
    showChestStage();
    resetChestVisual();
  }

  const hit = el("creator-chest-tap");
  const chestStage = el("creator-chest-stage-chest");
  if (!hit) return;
  if (hit.disabled) {
    hit.disabled = false;
    resetChestVisual();
  }

  chestOpening = true;
  hit.disabled = true;
  el("creator-chest-open-hint")?.classList.add("creator-chest-fs__open-hint--hide");

  const wonPromise = rollLoot();

  chestStage?.classList.remove("hidden");
  if (chestStage) chestStage.hidden = false;
  el("creator-chest-open-hint")?.classList.remove("creator-chest-fs__open-hint--hide");

  chestStage?.classList.add("creator-chest-fs__stage--charge");
  hit.classList.add("creator-chest-fs__chest-hit--charge");
  try {
    navigator.vibrate?.([8, 22, 10, 24]);
  } catch {
    /* ignore */
  }
  void playChestChargeRumble();

  await waitMs(CHARGE_MS);

  chestStage?.classList.remove("creator-chest-fs__stage--charge");
  chestStage?.classList.add("creator-chest-fs__stage--opening");
  hit.classList.remove("creator-chest-fs__chest-hit--charge");
  hit.classList.add("creator-chest-fs__chest-hit--open");
  burstOpenParticles();
  burstRisingLoot();
  pulseChestOpen();
  void playChestOpenSting();

  window.setTimeout(() => setLootMulticolorBg(true, { surge: true }), LOOT_BG_DELAY_MS);
  window.setTimeout(() => {
    panel?.classList.add("creator-chest-fs--open-shake");
    window.setTimeout(() => panel?.classList.remove("creator-chest-fs--open-shake"), 520);
  }, SHAKE_AT_MS);
  window.setTimeout(() => {
    burstOpenParticles({ append: true, count: 16, delayBase: 0.02, spread: 220 });
  }, 430);

  await waitMs(OPEN_MS);
  const won = await wonPromise;
  chestStage?.classList.remove("creator-chest-fs__stage--opening");
  startRewardSequence(won);
  chestOpening = false;
}

async function onChestTap() {
  if (!isCreatorMode() || chestOpening) return;
  await performChestOpen({ fromAutoGift: false });
}

/** Après validation d’un code cadeau boîte : enchaîne les ouvertures sans bouton hub. */
export async function startGiftChestOpens(count) {
  const n = Math.max(1, Math.floor(Number(count) || 0));
  giftAutoMode = true;
  document.body.classList.add("creator-chest-auto-open");
  giftOpensRemaining = n;
  openChestPanel({ skipEnter: true });
  await waitMs(80);
  await performChestOpen({ fromAutoGift: true });
}

/** Code skin déjà possédé : une ouverture de boîte avec un montant fixe (ex. 200 pièces). */
export async function startGiftChestFixedCoins(amount) {
  const coins = Math.max(1, Math.floor(Number(amount) || 0));
  giftAutoMode = true;
  document.body.classList.add("creator-chest-auto-open");
  giftOpensRemaining = 1;
  openChestPanel({ skipEnter: true });
  await waitMs(80);
  await performChestOpen({
    fromAutoGift: true,
    rollLoot: async () => {
      addCurrency(coins);
      updateHubCurrencyDisplay();
      return [{ id: 1, view: { kind: "coins", amount: coins } }];
    },
  });
}

export function syncCreatorChestUi() {
  const btn = el("btn-creator-chest");
  if (!btn) return;
  const show = isCreatorMode();
  btn.hidden = !show;
  btn.classList.toggle("hidden", !show);
  btn.classList.remove("hub-nav-btn--chest-gift");
  btn.disabled = !show;
  btn.textContent = "Boîte";
  if (!show && !giftAutoMode) ensureChestPanelClosed();
}

export function initCreatorChestUi() {
  ensureChestPanelClosed();
  syncCreatorChestUi();

  el("btn-creator-chest")?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canUseCreatorChest()) return;
    openChestPanel();
  });

  el("creator-chest-tap")?.addEventListener("click", () => {
    void onChestTap();
  });

  el("creator-chest-advance")?.addEventListener("click", advanceReward);
  el("creator-chest-recap-close")?.addEventListener("click", advanceReward);

  window.addEventListener("keydown", (e) => {
    const panel = el("creator-chest-panel");
    if (!panel || panel.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeChestPanel();
    }
  });
}