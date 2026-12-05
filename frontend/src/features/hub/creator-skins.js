import { isCreatorMode } from "./creator-mode.js";
import { getCatalogPersos } from "../lorus/lorus-catalog.js";
import { lorusReducedMotion } from "./lorus-neon-sparks.js";
import {
  ensureSkinsCatalog,
  canonicalCharacterId,
  getSkinsCatalog,
  isEquippedSkin,
  isSkinUnlocked,
  setEquippedSkin,
  applySkinAccentToElement,
} from "./lorus-skins.js";

/** @param {object} skin */
function applySkinAnimStage(stage, skin) {
  if (!stage || !skin) return;
  stage.classList.remove(
    "skins-detail-stage--reading",
    "skins-detail-stage--hacker",
    "skins-detail-stage--descend",
    "skins-detail-stage--shadow",
    "skins-detail-stage--look",
    "skins-detail-stage--blade",
    "skins-detail-stage--mecha",
    "skins-detail-stage--thunder",
    "skins-detail-stage--astral",
    "skins-detail-stage--demon",
    "skins-detail-stage--angel",
  );
  const map = {
    reading: "skins-detail-stage--reading",
    hacker: "skins-detail-stage--hacker",
    descend: "skins-detail-stage--descend",
    shadow: "skins-detail-stage--shadow",
    look: "skins-detail-stage--look",
    blade: "skins-detail-stage--blade",
    mecha: "skins-detail-stage--mecha",
    thunder: "skins-detail-stage--thunder",
    astral: "skins-detail-stage--astral",
    demon: "skins-detail-stage--demon",
    angel: "skins-detail-stage--angel",
  };
  const cls = map[skin.animation];
  if (cls) stage.classList.add(cls);
}

/** @param {HTMLImageElement} img @param {object} skin */
function applySkinAnimImg(img, skin) {
  if (!img || !skin) return;
  img.classList.remove(
    "skins-detail-img--reading",
    "skins-detail-img--hacker",
    "skins-detail-img--descend",
    "skins-detail-img--shadow",
    "skins-detail-img--look",
    "skins-detail-img--blade",
    "skins-detail-img--mecha",
    "skins-detail-img--thunder",
    "skins-detail-img--astral",
    "skins-detail-img--demon",
    "skins-detail-img--angel",
  );
  if (skin.animation) img.classList.add(`skins-detail-img--${skin.animation}`);
  applySkinAccentToElement(img, skin);
}

function el(id) {
  return document.getElementById(id);
}

let panelOpen = false;
let detailSkin = null;

function setSceneLive(on) {
  el("skins-panel")?.classList.toggle("skins-panel--live", on);
  el("skins-scene-host")?.classList.toggle("skins-scene-host--live", on);
}

function setPanelOpen(open) {
  panelOpen = open;
  const panel = el("skins-panel");
  if (!panel) return;
  panel.classList.toggle("hidden", !open);
  panel.hidden = !open;
  if (open) {
    detailSkin = null;
    el("skins-sheet")?.classList.remove("skins-sheet--detail");
    renderSkinsGrid();
    hideSkinDetail();
    setSceneLive(true);
    el("skins-backdrop")?.focus();
  } else {
    setSceneLive(false);
  }
}

export async function openSkinsPanel() {
  await ensureSkinsCatalog({ reload: true });
  setPanelOpen(true);
}

export function closeSkinsPanel() {
  setPanelOpen(false);
}

function characterLabel(characterId) {
  const fromCatalog = getCatalogPersos().find((p) => p.id === characterId);
  if (fromCatalog?.name) return fromCatalog.name;
  const fromSkin = getSkinsCatalog().find((s) => s.characterId === characterId);
  return fromSkin?.characterName || characterId || "Personnage";
}

function renderSkinsGrid() {
  const grid = el("skins-grid");
  const empty = el("skins-empty");
  if (!grid) return;

  grid.replaceChildren();
  const skinsCatalog = getSkinsCatalog();
  if (!skinsCatalog.length) {
    empty?.classList.remove("hidden");
    if (empty) empty.hidden = false;
    return;
  }
  empty?.classList.add("hidden");
  if (empty) empty.hidden = true;

  skinsCatalog.forEach((skin, index) => {
    const li = document.createElement("li");
    li.className = "skins-card";
    li.style.setProperty("--skin-i", String(index));

    const equipped = isEquippedSkin(skin.characterId, skin.id);
    const unlocked = isSkinUnlocked(skin.id);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "skins-card__btn";
    if (skin.accent) btn.dataset.skinAccent = skin.accent;
    if (equipped) btn.classList.add("skins-card__btn--equipped");
    if (!unlocked) btn.classList.add("skins-card__btn--locked");

    const frame = document.createElement("div");
    frame.className = "skins-card__frame";

    const thumb = document.createElement("img");
    thumb.className = "skins-card__thumb";
    thumb.src = skin.src || skin.pixelSrc || "";
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.decoding = "async";
    thumb.draggable = false;
    applySkinAccentToElement(thumb, skin);
    if (skin.animation) thumb.classList.add("skins-card__thumb--live");

    if (equipped || !unlocked) {
      const mark = document.createElement("span");
      mark.className = "skins-card__equipped";
      mark.textContent = equipped ? "✓" : "🔒";
      frame.append(thumb, mark);
    } else {
      frame.append(thumb);
    }

    const body = document.createElement("div");
    body.className = "skins-card__body";

    const who = document.createElement("span");
    who.className = "skins-card__who";
    who.textContent = characterLabel(skin.characterId);

    const title = document.createElement("span");
    title.className = "skins-card__title";
    title.textContent = skin.name || "Skin";

    const rarity = skin.rarity === "secret" ? "secret" : "legendary";
    const rarityEl = document.createElement("span");
    rarityEl.className = `skins-card__rarity skins-card__rarity--${rarity}`;
    rarityEl.textContent = rarity === "secret" ? "Secret" : "Légendaire";

    body.append(who, title, rarityEl);
    btn.append(frame, body);
    btn.setAttribute("aria-label", `${characterLabel(skin.characterId)} — ${skin.name || "Skin"}`);
    btn.addEventListener("click", () => showSkinDetail(skin));

    li.append(btn);
    grid.append(li);
  });
}

function hideSkinDetail() {
  const detail = el("skins-detail");
  const sheet = el("skins-sheet");
  detail?.classList.add("hidden");
  if (detail) detail.hidden = true;
  sheet?.classList.remove("skins-sheet--detail");
  detailSkin = null;
}

function showSkinDetail(skin) {
  detailSkin = skin;
  const detail = el("skins-detail");
  const sheet = el("skins-sheet");
  const stage = el("skins-detail-stage");
  const hero = el("skins-detail-hero");
  const nameEl = el("skins-detail-name");
  const equipBtn = el("skins-detail-equip");
  if (!detail || !hero) return;

  sheet?.classList.add("skins-sheet--detail");
  if (stage) {
    applySkinAnimStage(stage, skin);
  }

  const fx = el("skins-detail-fx");
  fx?.querySelectorAll(".skin-blade-spark").forEach((node) => node.remove());
  if (skin.animation === "blade") {
    for (const i of [1, 2, 3]) {
      const spark = document.createElement("span");
      spark.className = `skin-blade-spark skin-blade-spark--${i}`;
      fx?.append(spark);
    }
  }

  hero.replaceChildren();
  const img = document.createElement("img");
  img.className = "skins-detail-img";
  applySkinAnimImg(img, skin);
  img.src = skin.src || skin.pixelSrc || "";
  img.alt = "";
  img.draggable = false;
  hero.append(img);

  if (nameEl) {
    const rarityLabel = skin.rarity === "secret" ? "Secret" : "Légendaire";
    nameEl.textContent = `${characterLabel(skin.characterId)} · ${skin.name || "Skin"} · ${rarityLabel}`;
  }

  const equipped = isEquippedSkin(skin.characterId, skin.id);
  const unlocked = isSkinUnlocked(skin.id);
  if (equipBtn) {
    equipBtn.hidden = false;
    equipBtn.classList.toggle("skins-detail-equip--on", equipped || !unlocked);
    equipBtn.textContent = unlocked
      ? equipped
        ? "Équipé"
        : "Équiper"
      : "Disponible au magasin";
    equipBtn.disabled = !unlocked;
    equipBtn.onclick = () => {
      if (!unlocked) return;
      const who = canonicalCharacterId(skin.characterId);
      if (equipped) {
        setEquippedSkin(who, null);
      } else {
        setEquippedSkin(who, skin.id);
      }
      renderSkinsGrid();
      showSkinDetail(skin);
    };
  }

  detail.classList.remove("hidden");
  detail.hidden = false;

  if (!lorusReducedMotion()) {
    detail.classList.remove("skins-detail--replay");
    requestAnimationFrame(() => detail.classList.add("skins-detail--replay"));
  }
}

export function syncCreatorSkinsUi() {
  const btn = el("btn-creator-skin");
  if (!btn) return;
  const show = isCreatorMode();
  btn.hidden = !show;
  btn.classList.toggle("hidden", !show);
  if (!show) closeSkinsPanel();
}

export async function initCreatorSkinsUi() {
  await ensureSkinsCatalog();
  syncCreatorSkinsUi();

  el("btn-creator-skin")?.addEventListener("click", () => openSkinsPanel());
  el("skins-close")?.addEventListener("click", () => closeSkinsPanel());
  el("skins-backdrop")?.addEventListener("click", () => closeSkinsPanel());
  el("skins-detail-back")?.addEventListener("click", () => hideSkinDetail());

  window.addEventListener("keydown", (e) => {
    if (!panelOpen || e.key !== "Escape") return;
    if (detailSkin) {
      hideSkinDetail();
      return;
    }
    closeSkinsPanel();
  });

  window.addEventListener("guerre-lorus-skin-change", () => {
    if (panelOpen) renderSkinsGrid();
    if (detailSkin) showSkinDetail(detailSkin);
  });
}