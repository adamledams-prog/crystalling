const STORAGE_GIFT_CHESTS = "guerre_gift_chest_credits";

export function getGiftChestCredits() {
  try {
    const n = Number(localStorage.getItem(STORAGE_GIFT_CHESTS) || "0");
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function addGiftChestCredits(delta) {
  const add = Math.max(0, Math.floor(Number(delta) || 0));
  if (!add) return getGiftChestCredits();
  const next = getGiftChestCredits() + add;
  localStorage.setItem(STORAGE_GIFT_CHESTS, String(next));
  return next;
}

export function consumeGiftChestCredit() {
  const cur = getGiftChestCredits();
  if (cur < 1) return false;
  localStorage.setItem(STORAGE_GIFT_CHESTS, String(cur - 1));
  return true;
}