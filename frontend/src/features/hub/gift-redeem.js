import { apiRedeemGift } from "./gift-api.js";
import { addCurrency, updateHubCurrencyDisplay } from "./currency.js";
import { getSavedPseudo } from "../profile/profile-store.js";
import { incrementGiftsRedeemedCount } from "../accounts/account-store.js";
import { startGiftChestOpens } from "./creator-chest.js";
import {
  ensureSkinsCatalog,
  getSkinById,
  isSkinUnlocked,
  unlockSkin,
} from "./lorus-skins.js";
import { playSkinReveal } from "./skin-reveal.js";

function el(id) {
  return document.getElementById(id);
}

function closeCodePanelAfterGift() {
  const panel = el("code-panel");
  panel?.classList.add("hidden");
  if (panel) panel.hidden = true;
  const codeInput = el("code-input");
  if (codeInput) codeInput.value = "";
  const codeHint = el("code-hint");
  if (codeHint) {
    codeHint.textContent = "";
    codeHint.classList.add("hidden");
  }
}

/** Entrée code joueur : crédit immédiat si le code cadeau est valide. */
export async function tryRedeemGiftFromCodeInput(raw) {
  const trimmed = String(raw ?? "").trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length !== 4 || digits === "5555") return { handled: false };

  const pseudo = getSavedPseudo() || "";
  const data = await apiRedeemGift(trimmed, pseudo);

  if (!data?.ok) {
    if (data?.error === "not_found") return { handled: false };
    const msg =
      data?.offline
        ? "Serveur indisponible — impossible d’utiliser ce code."
        : data?.error === "already_used"
          ? "Ce code a déjà été utilisé."
          : "Code cadeau invalide.";
    return { handled: true, error: msg };
  }

  const gift = data.gift;
  if (!gift?.type) {
    return { handled: true, error: "Réponse serveur invalide." };
  }
  if (gift.type !== "skin" && !gift?.amount) {
    return { handled: true, error: "Réponse serveur invalide." };
  }

  closeCodePanelAfterGift();
  incrementGiftsRedeemedCount();
  window.dispatchEvent(new CustomEvent("guerre-account-info-change"));

  if (gift.type === "coins") {
    addCurrency(gift.amount);
    updateHubCurrencyDisplay();
    return { handled: true, success: true };
  }

  if (gift.type === "skin") {
    await ensureSkinsCatalog();
    const skin = gift.skinId ? getSkinById(gift.skinId) : null;
    if (!skin) {
      return { handled: true, error: "Skin introuvable sur cette version du jeu." };
    }
    if (!isSkinUnlocked(skin.id)) {
      await playSkinReveal({
        name: `${skin.characterName || "Lorus"} · ${skin.name || "Skin"}`,
        src: skin.src,
        pixelSrc: skin.pixelSrc,
        rarity: skin.rarity,
      });
      unlockSkin(skin.id);
    }
    return { handled: true, success: true, skinUnlocked: true, skinId: gift.skinId };
  }

  void startGiftChestOpens(gift.amount);
  return { handled: true, success: true, chestStarted: true };
}