/**
 * API HTTP + WebSocket — présence, invitations, parties (multijoueur temps réel).
 */
import http from "node:http";
import { WebSocketServer } from "ws";
import {
  createGiftCode,
  loadGiftCodes,
  normalizeGiftCode,
  peekGiftCode,
  persistGiftCodes,
  redeemGiftCode,
} from "./gift-codes-store.js";

const PORT = Number(process.env.PORT) || 3000;
const CREATOR_GIFT_SECRET = String(process.env.CREATOR_GIFT_SECRET || "5555");
const PRESENCE_TTL_MS = 120_000;
const REQUEST_TTL_MS = 30 * 60_000;

/** @type {Map<string, { code: string, pseudo: string, battleCardId?: string, lastSeen: number }>} */
const lobby = new Map();

/** @type {Map<string, { code: string, pseudo: string, battleCardId: string, updatedAt: number }>} */
const profiles = new Map();

/** @type {Map<string, { id: string, fromCode: string, toCode: string, fromPseudo: string, status: string, createdAt: number }>} */
const requests = new Map();

/** Demandes d’ami (distinct des invitations partie). */
/** @type {Map<string, { id: string, fromCode: string, toCode: string, fromPseudo: string, status: string, createdAt: number }>} */
const friendRequests = new Map();

/** @type {Map<string, { id: string, members: string[], state: string, updatedAt: number }>} */
const parties = new Map();

/** @type {Map<string, Set<import('ws').WebSocket>>} */
const socketsByCode = new Map();

function pruneLobby() {
  const now = Date.now();
  for (const [code, row] of lobby) {
    if (now - row.lastSeen > PRESENCE_TTL_MS) lobby.delete(code);
  }
}

function pruneRequests() {
  const now = Date.now();
  for (const [id, row] of requests) {
    if (now - row.createdAt > REQUEST_TTL_MS) requests.delete(id);
  }
  for (const [id, row] of friendRequests) {
    if (now - row.createdAt > REQUEST_TTL_MS) friendRequests.delete(id);
  }
}

function newRequestId() {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve(null);
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(body);
}

function normalizeCode(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  return digits.length === 4 ? digits : null;
}

function registerSocket(code, ws) {
  if (!socketsByCode.has(code)) socketsByCode.set(code, new Set());
  socketsByCode.get(code).add(ws);
  ws.__guerreCode = code;
}

function unregisterSocket(ws) {
  const code = ws.__guerreCode;
  if (!code) return;
  const set = socketsByCode.get(code);
  if (set) {
    set.delete(ws);
    if (!set.size) socketsByCode.delete(code);
  }
}

function broadcastToCode(code, payload) {
  const set = socketsByCode.get(code);
  if (!set) return;
  const raw = JSON.stringify(payload);
  for (const ws of set) {
    if (ws.readyState === 1) ws.send(raw);
  }
}

function notifyInviteCreated(row) {
  broadcastToCode(row.toCode, {
    type: "invite",
    invite: {
      id: row.id,
      fromCode: row.fromCode,
      fromPseudo: row.fromPseudo,
      status: "pending",
    },
  });
  broadcastToCode(row.fromCode, {
    type: "invite:sent",
    invite: { id: row.id, toCode: row.toCode, status: "pending" },
  });
}

const PARTY_SLOT_COUNT = 10;

function memberSnapshot(code, party) {
  const row = profiles.get(code) || lobby.get(code);
  return {
    code,
    pseudo: row?.pseudo?.trim() || `Ami ${code}`,
    battleCardId: row?.battleCardId || "cubes-violet",
    ready: Boolean(party?.ready?.[code]),
  };
}

function findPartyByMember(code) {
  for (const [id, party] of parties) {
    if (party.members.includes(code)) return { id, party };
  }
  return null;
}

function activePartyMemberCodes(party) {
  pruneLobby();
  return party.members.filter((code) => lobby.has(code));
}

function buildPartyPayload(party) {
  if (!party || party.state === "ended") return null;
  const online = activePartyMemberCodes(party);
  const roster = online.map((code) => memberSnapshot(code, party));
  while (roster.length < PARTY_SLOT_COUNT) roster.push(null);
  return {
    id: party.id,
    state: party.state,
    slots: PARTY_SLOT_COUNT,
    members: online,
    roster: roster.slice(0, PARTY_SLOT_COUNT),
    updatedAt: party.updatedAt,
  };
}

function broadcastPartyUpdate(party) {
  const payload = buildPartyPayload(party);
  if (!payload) return;
  for (const code of party.members) {
    broadcastToCode(code, { type: "party:update", party: payload });
  }
}

function dissolveParty(partyId, { byCode, reason = "leave" } = {}) {
  const party = parties.get(partyId);
  if (!party) return false;
  const members = [...party.members];
  party.state = "ended";
  parties.delete(partyId);
  for (const code of members) {
    broadcastToCode(code, { type: "party:ended", partyId, byCode, reason });
  }
  return true;
}

function profileSnapshot(code) {
  const row = profiles.get(code) || lobby.get(code);
  if (!row && !code) return null;
  return {
    code,
    pseudo: row?.pseudo?.trim() || `Ami ${code}`,
    battleCardId: row?.battleCardId || "cubes-violet",
  };
}

function notifyFriendRequestCreated(row) {
  broadcastToCode(row.toCode, {
    type: "friend:request",
    request: {
      id: row.id,
      fromCode: row.fromCode,
      fromPseudo: row.fromPseudo,
      status: "pending",
    },
  });
}

function notifyFriendRequestResponded(row) {
  if (row.status === "accepted") {
    const toFriend = profileSnapshot(row.toCode);
    const fromFriend = profileSnapshot(row.fromCode);
    broadcastToCode(row.fromCode, { type: "friend:accepted", friend: toFriend, id: row.id });
    broadcastToCode(row.toCode, { type: "friend:accepted", friend: fromFriend, id: row.id });
    return;
  }
  broadcastToCode(row.fromCode, {
    type: "friend:refused",
    id: row.id,
    toCode: row.toCode,
  });
  broadcastToCode(row.toCode, {
    type: "friend:refused",
    id: row.id,
    fromCode: row.fromCode,
    local: true,
  });
}

function notifyInviteResponded(row) {
  broadcastToCode(row.fromCode, {
    type: "invite:responded",
    id: row.id,
    status: row.status,
    toCode: row.toCode,
  });
  broadcastToCode(row.toCode, {
    type: "invite:responded",
    id: row.id,
    status: row.status,
    fromCode: row.fromCode,
  });
}

function startPartyFromRequest(row) {
  const partyId = `pty_${row.id}`;
  const party = {
    id: partyId,
    members: [row.fromCode, row.toCode],
    state: "ready",
    ready: {},
    updatedAt: Date.now(),
  };
  parties.set(partyId, party);
  broadcastPartyUpdate(party);
  return party;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host}`);
  const path = url.pathname;

  try {
    if (path === "/api/health" && req.method === "GET") {
      send(res, 200, { ok: true, ws: true });
      return;
    }

    if (path === "/api/lobby/pulse" && req.method === "POST") {
      const body = await readBody(req);
      const code = normalizeCode(body?.code);
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      const pseudo = String(body?.pseudo || "Joueur").slice(0, 24);
      const battleCardId = String(body?.battleCardId || "cubes-violet").slice(0, 64);
      const now = Date.now();
      lobby.set(code, { code, pseudo, battleCardId, lastSeen: now });
      profiles.set(code, { code, pseudo, battleCardId, updatedAt: now });
      const joined = findPartyByMember(code);
      if (joined?.party?.state === "ready") {
        joined.party.updatedAt = now;
        broadcastPartyUpdate(joined.party);
      }
      send(res, 200, { ok: true });
      return;
    }

    if (path === "/api/lobby/profile" && req.method === "GET") {
      const code = normalizeCode(url.searchParams.get("code"));
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      const row = profiles.get(code) || lobby.get(code);
      if (!row) {
        send(res, 200, { ok: true, profile: null });
        return;
      }
      send(res, 200, {
        ok: true,
        profile: {
          code,
          pseudo: row.pseudo,
          battleCardId: row.battleCardId || "cubes-violet",
        },
      });
      return;
    }

    if (path === "/api/lobby/leave" && req.method === "POST") {
      const body = await readBody(req);
      const code = normalizeCode(body?.code);
      if (code) lobby.delete(code);
      send(res, 200, { ok: true });
      return;
    }

    if (path === "/api/lobby/players" && req.method === "GET") {
      pruneLobby();
      const players = [...lobby.values()].sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr"));
      send(res, 200, { ok: true, players });
      return;
    }

    if (path === "/api/lobby/request" && req.method === "POST") {
      const body = await readBody(req);
      const fromCode = normalizeCode(body?.fromCode);
      const toCode = normalizeCode(body?.toCode);
      if (!fromCode || !toCode || fromCode === toCode) {
        send(res, 400, { ok: false, error: "invalid_codes" });
        return;
      }
      pruneRequests();
      const dup = [...requests.values()].find(
        (r) => r.status === "pending" && r.fromCode === fromCode && r.toCode === toCode
      );
      if (dup) {
        send(res, 200, { ok: true, id: dup.id, already: true });
        return;
      }
      const id = newRequestId();
      const fromPseudo = String(body?.fromPseudo || "Joueur").slice(0, 24);
      const row = {
        id,
        fromCode,
        toCode,
        fromPseudo,
        status: "pending",
        createdAt: Date.now(),
      };
      requests.set(id, row);
      notifyInviteCreated(row);
      send(res, 200, { ok: true, id });
      return;
    }

    if (path === "/api/lobby/inbox" && req.method === "GET") {
      const code = normalizeCode(url.searchParams.get("code"));
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      pruneRequests();
      const inbox = [...requests.values()].filter((r) => r.toCode === code && r.status === "pending");
      send(res, 200, { ok: true, inbox });
      return;
    }

    if (path === "/api/lobby/outbox" && req.method === "GET") {
      const code = normalizeCode(url.searchParams.get("code"));
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      pruneRequests();
      const mine = [...requests.values()].filter((r) => r.fromCode === code);
      const pending = mine.filter((r) => r.status === "pending");
      const settled = mine.filter(
        (r) => r.status !== "pending" && Date.now() - r.createdAt < 120_000
      );
      send(res, 200, { ok: true, pending, settled });
      return;
    }

    if (path === "/api/lobby/friend-request" && req.method === "POST") {
      const body = await readBody(req);
      const fromCode = normalizeCode(body?.fromCode);
      const toCode = normalizeCode(body?.toCode);
      if (!fromCode || !toCode || fromCode === toCode) {
        send(res, 400, { ok: false, error: "invalid_codes" });
        return;
      }
      const target = profiles.get(toCode) || lobby.get(toCode);
      if (!target) {
        send(res, 404, { ok: false, error: "unknown_code" });
        return;
      }
      pruneRequests();
      const dup = [...friendRequests.values()].find(
        (r) => r.status === "pending" && r.fromCode === fromCode && r.toCode === toCode
      );
      if (dup) {
        send(res, 200, { ok: true, id: dup.id, already: true });
        return;
      }
      const id = newRequestId();
      const fromPseudo = String(body?.fromPseudo || "Joueur").slice(0, 24);
      const row = {
        id,
        fromCode,
        toCode,
        fromPseudo,
        status: "pending",
        createdAt: Date.now(),
      };
      friendRequests.set(id, row);
      notifyFriendRequestCreated(row);
      send(res, 200, { ok: true, id });
      return;
    }

    if (path === "/api/lobby/friend-inbox" && req.method === "GET") {
      const code = normalizeCode(url.searchParams.get("code"));
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      pruneRequests();
      const inbox = [...friendRequests.values()].filter((r) => r.toCode === code && r.status === "pending");
      send(res, 200, { ok: true, inbox });
      return;
    }

    if (path === "/api/lobby/friend-respond" && req.method === "POST") {
      const body = await readBody(req);
      const code = normalizeCode(body?.code);
      const id = String(body?.id || "");
      const accept = Boolean(body?.accept);
      const row = friendRequests.get(id);
      if (!row || row.toCode !== code || row.status !== "pending") {
        send(res, 404, { ok: false, error: "not_found" });
        return;
      }
      row.status = accept ? "accepted" : "refused";
      friendRequests.set(id, row);
      notifyFriendRequestResponded(row);
      const friend = accept ? profileSnapshot(row.fromCode) : null;
      send(res, 200, { ok: true, status: row.status, friend });
      return;
    }

    if (path === "/api/lobby/respond" && req.method === "POST") {
      const body = await readBody(req);
      const code = normalizeCode(body?.code);
      const id = String(body?.id || "");
      const accept = Boolean(body?.accept);
      const row = requests.get(id);
      if (!row || row.toCode !== code) {
        send(res, 404, { ok: false, error: "not_found" });
        return;
      }
      row.status = accept ? "accepted" : "refused";
      requests.set(id, row);
      notifyInviteResponded(row);
      let partyPayload = null;
      if (accept) {
        const party = startPartyFromRequest(row);
        partyPayload = buildPartyPayload(party);
      }
      send(res, 200, { ok: true, status: row.status, party: partyPayload });
      return;
    }

    if (path === "/api/lobby/party" && req.method === "GET") {
      const code = normalizeCode(url.searchParams.get("code"));
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      const found = findPartyByMember(code);
      send(res, 200, {
        ok: true,
        party: found?.party ? buildPartyPayload(found.party) : null,
      });
      return;
    }

    if (path === "/api/lobby/party/ready" && req.method === "POST") {
      const body = await readBody(req);
      const code = normalizeCode(body?.code);
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      const found = findPartyByMember(code);
      if (!found?.party) {
        send(res, 404, { ok: false, error: "no_party" });
        return;
      }
      if (!found.party.ready) found.party.ready = {};
      const markReady = body?.ready !== false;
      if (markReady) found.party.ready[code] = true;
      else delete found.party.ready[code];
      found.party.updatedAt = Date.now();
      broadcastPartyUpdate(found.party);
      send(res, 200, {
        ok: true,
        ready: markReady,
        party: buildPartyPayload(found.party),
      });
      return;
    }

    if (path === "/api/lobby/party/leave" && req.method === "POST") {
      const body = await readBody(req);
      const code = normalizeCode(body?.code);
      if (!code) {
        send(res, 400, { ok: false, error: "invalid_code" });
        return;
      }
      const found = findPartyByMember(code);
      if (!found) {
        send(res, 200, { ok: true, ended: true, already: true });
        return;
      }
      dissolveParty(found.id, { byCode: code, reason: "leave" });
      send(res, 200, { ok: true, ended: true });
      return;
    }

    if (path === "/api/gifts/create" && req.method === "POST") {
      const body = await readBody(req);
      const secret = String(body?.secret ?? "").trim();
      if (secret !== CREATOR_GIFT_SECRET) {
        send(res, 403, { ok: false, error: "forbidden" });
        return;
      }
      const type =
        body?.type === "chest"
          ? "chest"
          : body?.type === "coins"
            ? "coins"
            : body?.type === "skin"
              ? "skin"
              : null;
      if (!type) {
        send(res, 400, { ok: false, error: "invalid_type" });
        return;
      }
      const result = createGiftCode({
        type,
        amount: body?.amount,
        skinId: body?.skinId,
      });
      if (!result.ok) {
        send(res, 400, result);
        return;
      }
      await persistGiftCodes();
      send(res, 200, {
        ok: true,
        code: result.display,
        gift: {
          type: result.gift.type,
          amount: result.gift.amount,
          ...(result.gift.skinId ? { skinId: result.gift.skinId } : {}),
        },
      });
      return;
    }

    if (path === "/api/gifts/peek" && req.method === "GET") {
      const raw = url.searchParams.get("code");
      const result = peekGiftCode(raw);
      if (!result.ok) {
        send(res, 200, result);
        return;
      }
      send(res, 200, result);
      return;
    }

    if (path === "/api/gifts/redeem" && req.method === "POST") {
      const body = await readBody(req);
      const raw = body?.code;
      const usedBy = String(body?.usedBy || body?.pseudo || "").slice(0, 64);
      const result = redeemGiftCode(raw, usedBy);
      if (!result.ok) {
        send(res, 200, result);
        return;
      }
      await persistGiftCodes();
      send(res, 200, result);
      return;
    }

    send(res, 404, { ok: false, error: "not_found" });
  } catch (err) {
    console.error(err);
    send(res, 500, { ok: false, error: "server_error" });
  }
});

const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      const code = normalizeCode(msg?.code);
      if (msg?.type === "register" && code) {
        registerSocket(code, ws);
        ws.send(JSON.stringify({ type: "registered", ok: true, code }));
      }
    } catch {
      /* ignore */
    }
  });

  ws.on("close", () => unregisterSocket(ws));
});

await loadGiftCodes();
const HOST = process.env.HOST || "0.0.0.0";
server.listen(PORT, HOST, () => {
  console.log(`[guerre-backend] http://${HOST}:${PORT}  ws://${HOST}:${PORT}/ws`);
});