import { isCreatorMode } from "./creator-mode.js";
import { apiCreateGift } from "./gift-api.js";
import { createCurrencyIconEl } from "./currency.js";

const CREATOR_GIFT_SECRET = "5555";
const CHEST_IMG = "./images/creator-chest.png";

function el(id) {
  return document.getElementById(id);
}

function fillGiftTypeIcon(container, type, sizeClass = "gift-icon--md") {
  if (!container) return;
  container.replaceChildren();
  if (type === "coins") {
    container.append(createCurrencyIconEl({ extraClass: `gift-icon ${sizeClass}` }));
    return;
  }
  const img = document.createElement("img");
  img.src = CHEST_IMG;
  img.alt = "";
  img.className = `gift-icon gift-icon--chest ${sizeClass}`;
  img.draggable = false;
  container.append(img);
}

export function initCreatorGiftUi() {
  const panel = el("creator-gift-panel");
  const sheet = panel?.querySelector(".gift-sheet");
  const backdrop = el("creator-gift-backdrop");
  const stepType = el("creator-gift-step-type");
  const stepDetail = el("creator-gift-step-detail");
  const stepCode = el("creator-gift-step-code");
  const pickCoinsIcon = el("creator-gift-pick-coins-icon");
  const badgeIcon = el("creator-gift-type-badge-icon");
  const previewAmount = el("creator-gift-preview-amount");
  const previewIcon = el("creator-gift-preview-icon");
  const typeBadge = el("creator-gift-type-badge");
  const amountInput = el("creator-gift-amount");
  const hint = el("creator-gift-hint");
  const codeOut = el("creator-gift-code-out");
  const form = el("creator-gift-form");

  let selectedType = null;
  let lastCode = "";

  fillGiftTypeIcon(pickCoinsIcon, "coins", "gift-icon--lg");

  const updatePreview = () => {
    if (!selectedType) return;
    fillGiftTypeIcon(previewIcon, selectedType, "gift-icon--md");
    const amount = Math.floor(Number(amountInput?.value || "0"));
    if (previewAmount) {
      previewAmount.textContent = Number.isFinite(amount) && amount >= 1 ? String(amount) : "—";
    }
  };

  const hideCodeStep = () => {
    stepCode?.classList.add("hidden");
    if (stepCode) stepCode.hidden = true;
    sheet?.classList.remove("gift-sheet--code-only");
    panel?.classList.remove("creator-gift-panel--code-only");
  };

  const showStepType = () => {
    selectedType = null;
    lastCode = "";
    hideCodeStep();
    stepType?.classList.remove("hidden");
    if (stepType) stepType.hidden = false;
    stepDetail?.classList.add("hidden");
    if (stepDetail) stepDetail.hidden = true;
    if (hint) {
      hint.textContent = "";
      hint.classList.add("hidden");
    }
  };

  const showStepDetail = (type) => {
    selectedType = type;
    hideCodeStep();
    if (typeBadge) typeBadge.dataset.giftType = type;
    fillGiftTypeIcon(badgeIcon, type, "gift-icon--sm");
    if (amountInput) {
      amountInput.max = type === "chest" ? "99" : "999999";
      amountInput.value = type === "chest" ? "1" : "100";
    }
    stepType?.classList.add("hidden");
    if (stepType) stepType.hidden = true;
    stepDetail?.classList.remove("hidden");
    if (stepDetail) stepDetail.hidden = false;
    updatePreview();
    setTimeout(() => amountInput?.focus(), 60);
  };

  const showCodeOnly = (code) => {
    lastCode = code;
    if (codeOut) codeOut.textContent = code;
    stepType?.classList.add("hidden");
    if (stepType) stepType.hidden = true;
    stepDetail?.classList.add("hidden");
    if (stepDetail) stepDetail.hidden = true;
    stepCode?.classList.remove("hidden");
    if (stepCode) stepCode.hidden = false;
    sheet?.classList.add("gift-sheet--code-only");
    panel?.classList.add("creator-gift-panel--code-only");
  };

  const closePanel = () => {
    panel?.classList.add("hidden");
    if (panel) panel.hidden = true;
    if (amountInput) amountInput.value = "100";
    showStepType();
  };

  const openPanel = () => {
    if (!isCreatorMode()) return;
    panel?.classList.remove("hidden");
    if (panel) panel.hidden = false;
    showStepType();
  };

  const copyCode = async () => {
    if (!lastCode) return;
    try {
      await navigator.clipboard.writeText(lastCode);
      if (hint) {
        hint.textContent = "Code copié.";
        hint.classList.remove("hidden");
      }
    } catch {
      if (hint) {
        hint.textContent = "Copie manuelle : sélectionne le code.";
        hint.classList.remove("hidden");
      }
    }
  };

  el("creator-gift-pick-coins")?.addEventListener("click", () => showStepDetail("coins"));
  el("creator-gift-pick-chest")?.addEventListener("click", () => showStepDetail("chest"));
  el("creator-gift-back")?.addEventListener("click", () => showStepType());
  el("creator-gift-new")?.addEventListener("click", () => showStepType());

  amountInput?.addEventListener("input", updatePreview);

  el("btn-creator-gift")?.addEventListener("click", openPanel);
  el("creator-gift-close")?.addEventListener("click", closePanel);
  backdrop?.addEventListener("click", closePanel);

  codeOut?.addEventListener("click", () => void copyCode());

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isCreatorMode() || !selectedType) return;
    const amount = Math.floor(Number(amountInput?.value || "0"));
    if (!Number.isFinite(amount) || amount < 1) {
      if (hint) {
        hint.textContent = "Choisis une quantité valide.";
        hint.classList.remove("hidden");
      }
      return;
    }
    if (hint) hint.classList.add("hidden");

    const data = await apiCreateGift({ secret: CREATOR_GIFT_SECRET, type: selectedType, amount });
    if (!data?.ok) {
      const msg =
        data?.offline
          ? "Serveur indisponible. Lance npm run dev avec l’API."
          : data?.error === "amount_too_large"
            ? "Quantité trop élevée."
            : "Impossible de créer le code.";
      if (hint) {
        hint.textContent = msg;
        hint.classList.remove("hidden");
      }
      return;
    }

    showCodeOnly(data.code || "");
  });
}