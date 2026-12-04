async function giftFetch(path, init) {
  try {
    const res = await fetch(path, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, offline: res.status >= 502, ...data };
    return data;
  } catch {
    return { ok: false, offline: true };
  }
}

export async function apiCreateGift({ secret, type, amount, skinId }) {
  const body = { secret, type };
  if (type === "skin") body.skinId = skinId;
  else body.amount = amount;
  return giftFetch("/api/gifts/create", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function apiPeekGift(code) {
  const q = encodeURIComponent(code);
  return giftFetch(`/api/gifts/peek?code=${q}`, { method: "GET" });
}

export async function apiRedeemGift(code, usedBy = "") {
  return giftFetch("/api/gifts/redeem", {
    method: "POST",
    body: JSON.stringify({ code, usedBy }),
  });
}