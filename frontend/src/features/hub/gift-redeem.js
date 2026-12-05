import { apiRedeemGift } from "./gift-api.js";
import { addCurrency, updateHubCurrencyDisplay } from "./currency.js";
import { getSavedPseudo } from "../profile/profile-store.js";
import { incrementGiftsRedeemedCount } from "../accounts/account-store.js";
import { startGiftChestFixedCoins, startGiftChestOpens } from "./creator-chest.js";
import {
  ensureSkinsCatalog,
  getSkinById,
  isSkinUnlocked,
  unlockSkin,
} from "./lorus-skins.js";
import { closeHubMenu } from "./hub-menu.js";
import { playSkinReveal } from "./skin-reveal.js";

const SKIN_GIFT_DUPLICATE_COINS = 200;

function el(id) {
  return document.getElementById(id);
}

function showHubGiftToast(message, { error = false } = {}) {
  const toast = el("game-invite-toast");
  if (!toast || !message) return;
  toast.textContent = message;
  toast.classList.toggle("game-invite-toast--error", error);
  toast.classList.remove("hidden");
  toast.hidden = false;
  clearTimeout(showHubGiftToast._t);
  showHubGiftToast._t = setTimeout(() => {
    toast.classList.add("hidden");
    toast.hidden = true;
  }, 3200);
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

async function revealSkinGift(skin) {
  const label = `${skin.characterName || "Lorus"} · ${skin.name || "Skin"}`;
  const alreadyOwned = isSkinUnlocked(skin.id);
  closeHubMenu();
  closeCodePanelAfterGift();

  if (alreadyOwned) {
    await startGiftChestFixedCoins(SKIN_GIFT_DUPLICATE_COINS);
    showHubGiftToast(
      `Tu as déjà ce skin — ${SKIN_GIFT_DUPLICATE_COINS} pièces en compensation !`,
    );
    return;
  }

  await playSkinReveal({
    name: label,
    src: skin.src,
    pixelSrc: skin.pixelSrc,
    rarity: skin.rarity,
    accent: skin.accent,
    cutout: Boolean(skin.cutout),
    animation: skin.animation,
  });
  unlockSkin(skin.id);
  showHubGiftToast(`${label} débloqué !`);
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

  if (gift.type === "skin") {
    await ensureSkinsCatalog({ reload: true });
    const skin = gift.skinId ? getSkinById(gift.skinId) : null;
    if (!skin) {
      return { handled: true, error: "Skin introuvable sur cette version du jeu." };
    }
    incrementGiftsRedeemedCount();
    window.dispatchEvent(new CustomEvent("guerre-account-info-change"));
    await revealSkinGift(skin);
    return { handled: true, success: true, skinUnlocked: true, skinId: gift.skinId };
  }

  closeCodePanelAfterGift();
  closeHubMenu();
  incrementGiftsRedeemedCount();
  window.dispatchEvent(new CustomEvent("guerre-account-info-change"));

  if (gift.type === "coins") {
    addCurrency(gift.amount);
    updateHubCurrencyDisplay();
    showHubGiftToast(`+${gift.amount} pièces reçues !`);
    return { handled: true, success: true };
  }

  void startGiftChestOpens(gift.amount);
  return { handled: true, success: true, chestStarted: true };
}