import { updateHubCurrencyDisplay } from "./currency.js";
import { tryRedeemGiftFromCodeInput } from "./gift-redeem.js";

export const STORAGE_CREATOR = "guerre_creator_mode";
const CREATOR_CODE = "5555";

export function isCreatorMode() {
  return localStorage.getItem(STORAGE_CREATOR) === "1";
}

export function enableCreatorMode() {
  localStorage.setItem(STORAGE_CREATOR, "1");
  document.body.classList.add("mode-creator");
  updateCreatorBadge(true);
  syncCreatorNavUi();
  updateHubCurrencyDisplay();
}

export function disableCreatorMode() {
  localStorage.removeItem(STORAGE_CREATOR);
  document.body.classList.remove("mode-creator");
  updateCreatorBadge(false);
  syncCreatorNavUi();
  updateHubCurrencyDisplay();
}

/** Déblocage gratuit (hors mode créateur normal — pièces ∞ seulement). */
export function hasFullUnlock() {
  return false;
}

/** Déblocage fin : utiliser unlocks.js (Lorus, cartes). */
export function isUnlocked(_itemId) {
  return hasFullUnlock();
}

function updateCreatorBadge(show) {
  const badge = document.getElementById("hub-creator-badge");
  if (!badge) return;
  badge.classList.toggle("hidden", !show);
  badge.hidden = !show;
}

export function syncCreatorNavUi() {
  const on = isCreatorMode();
  document.querySelectorAll("[data-open-code]").forEach((btn) => {
    btn.hidden = on;
    btn.classList.toggle("hidden", on);
  });
  const exitBtn = document.getElementById("btn-creator-exit");
  if (exitBtn) {
    exitBtn.hidden = !on;
    exitBtn.classList.toggle("hidden", !on);
  }
  const resetBtn = document.getElementById("btn-creator-reset");
  if (resetBtn) {
    resetBtn.hidden = !on;
    resetBtn.classList.toggle("hidden", !on);
  }
  const giftBtn = document.getElementById("btn-creator-gift");
  if (giftBtn) {
    giftBtn.hidden = !on;
    giftBtn.classList.toggle("hidden", !on);
  }
  const dromaxDbg = document.getElementById("btn-creator-dromax");
  if (dromaxDbg) {
    dromaxDbg.hidden = !on;
    dromaxDbg.classList.toggle("hidden", !on);
  }
}

export function initCreatorModeFromStorage() {
  if (isCreatorMode()) {
    document.body.classList.add("mode-creator");
    updateCreatorBadge(true);
  } else {
    document.body.classList.remove("mode-creator");
    updateCreatorBadge(false);
  }
  syncCreatorNavUi();
}

export function initCreatorCodeUi({ onEnter, onExit, onReset } = {}) {
  const panel = document.getElementById("code-panel");
  const backdrop = document.getElementById("code-backdrop");
  const input = document.getElementById("code-input");
  const hint = document.getElementById("code-hint");
  const form = document.getElementById("code-form");

  const closePanel = () => {
    panel?.classList.add("hidden");
    if (panel) panel.hidden = true;
    if (hint) {
      hint.textContent = "";
      hint.classList.add("hidden");
    }
    if (input) input.value = "";
  };

  const openPanel = () => {
    if (isCreatorMode()) return;
    panel?.classList.remove("hidden");
    if (panel) panel.hidden = false;
    setTimeout(() => input?.focus(), 80);
  };

  document.querySelectorAll("[data-open-code]").forEach((btn) => {
    btn.addEventListener("click", openPanel);
  });

  document.getElementById("code-close")?.addEventListener("click", closePanel);
  backdrop?.addEventListener("click", closePanel);

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const raw = input?.value.trim() ?? "";
    if (raw === CREATOR_CODE) {
      closePanel();
      onEnter?.();
      return;
    }
    const gift = await tryRedeemGiftFromCodeInput(raw);
    if (gift?.handled) {
      if (gift.error && hint) {
        hint.textContent = gift.error;
        hint.classList.remove("hidden");
        input?.focus();
        input?.select();
      }
      return;
    }
    if (hint) {
      hint.textContent = "Code incorrect.";
      hint.classList.remove("hidden");
    }
    input?.focus();
    input?.select();
  });

  document.getElementById("btn-creator-exit")?.addEventListener("click", () => {
    onExit?.();
  });

  document.getElementById("btn-creator-reset")?.addEventListener("click", () => {
    const creator = isCreatorMode();
    const ok = confirm(
      creator
        ? "Revenir aux 3 Lorus de départ, 2 cartes de combat et 0 clé ?\nLes pièces restent illimitées."
        : "Revenir aux 3 Lorus de départ, 2 cartes de combat et 0 clé ?\nTon pseudo, tes pièces, Platine et amis ne sont pas effacés."
    );
    if (!ok) return;
    onReset?.();
  });
}