import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(__dirname, "..", "data", "gift-codes.json");

/** @type {Map<string, { code: string, type: 'coins' | 'chest', amount: number, createdAt: number, usedAt?: number, usedBy?: string }>} */
const codes = new Map();

const RESERVED_CREATOR_CODE = "5555";

export function normalizeGiftCode(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  return digits.length === 4 ? digits : "";
}

export function formatGiftCode(normalized) {
  return normalized;
}

export function randomGiftCodeNormalized() {
  for (let tries = 0; tries < 64; tries++) {
    const code = String(crypto.randomInt(0, 10_000)).padStart(4, "0");
    if (code === RESERVED_CREATOR_CODE) continue;
    if (!codes.has(code)) return code;
  }
  return null;
}

export function createGiftCode({ type, amount }) {
  const amt = Math.floor(Number(amount));
  if (type !== "coins" && type !== "chest") return { ok: false, error: "invalid_type" };
  if (!Number.isFinite(amt) || amt < 1) return { ok: false, error: "invalid_amount" };
  if (type === "coins" && amt > 999_999) return { ok: false, error: "amount_too_large" };
  if (type === "chest" && amt > 99) return { ok: false, error: "amount_too_large" };

  const normalized = randomGiftCodeNormalized();
  if (!normalized) return { ok: false, error: "collision" };

  const row = {
    code: normalized,
    type,
    amount: amt,
    createdAt: Date.now(),
  };
  codes.set(normalized, row);
  return { ok: true, gift: row, display: formatGiftCode(normalized) };
}

export function peekGiftCode(raw) {
  const key = normalizeGiftCode(raw);
  if (!key) return { ok: false, error: "invalid_code" };
  const row = codes.get(key);
  if (!row) return { ok: false, error: "not_found" };
  if (row.usedAt) return { ok: false, error: "already_used", usedAt: row.usedAt };
  return {
    ok: true,
    gift: {
      code: formatGiftCode(row.code),
      type: row.type,
      amount: row.amount,
    },
  };
}

export function redeemGiftCode(raw, usedBy = "") {
  const key = normalizeGiftCode(raw);
  if (!key) return { ok: false, error: "invalid_code" };
  const row = codes.get(key);
  if (!row) return { ok: false, error: "not_found" };
  if (row.usedAt) return { ok: false, error: "already_used" };
  row.usedAt = Date.now();
  row.usedBy = String(usedBy || "").slice(0, 64);
  codes.set(key, row);
  return {
    ok: true,
    gift: {
      code: formatGiftCode(row.code),
      type: row.type,
      amount: row.amount,
    },
  };
}

export async function loadGiftCodes() {
  codes.clear();
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const data = JSON.parse(raw);
    if (data && typeof data === "object") {
      for (const [key, row] of Object.entries(data)) {
        const code = normalizeGiftCode(key);
        if (!code || !row?.type || !row?.amount) continue;
        codes.set(code, { ...row, code });
      }
    }
  } catch {
    /* premier lancement */
  }
}

export async function persistGiftCodes() {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const obj = Object.fromEntries(codes);
  await fs.writeFile(FILE, JSON.stringify(obj, null, 2), "utf8");
}