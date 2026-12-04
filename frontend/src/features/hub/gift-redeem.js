import { apiRedeemGift } from "./gift-api.js";
import { addCurrency, updateHubCurrencyDisplay } from "./currency.js";
import { getSavedPseudo } from "../profile/profile-store.js";
import { startGiftChestOpens } from "./creator-chest.js";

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
  if (!gift?.type || !gift?.amount) {
    return { handled: true, error: "Réponse serveur invalide." };
  }

  closeCodePanelAfterGift();

  if (gift.type === "coins") {
    addCurrency(gift.amount);
    updateHubCurrencyDisplay();
    return { handled: true, success: true };
  }

  void startGiftChestOpens(gift.amount);
  return { handled: true, success: true, chestStarted: true };
}