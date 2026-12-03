import { getFriendCode } from "../friends/friends-store.js";

const listeners = new Set();
let ws = null;
let reconnectTimer = null;
let registeredCode = null;

function wsUrl() {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}/ws`;
}

export function onPartySocketMessage(handler) {
  listeners.add(handler);
  return () => listeners.delete(handler);
}

function dispatch(msg) {
  for (const fn of listeners) {
    try {
      fn(msg);
    } catch (err) {
      console.warn("[party-socket]", err);
    }
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectPartySocket();
  }, 4000);
}

export function connectPartySocket() {
  if (ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) return;

  try {
    ws = new WebSocket(wsUrl());
  } catch {
    scheduleReconnect();
    return;
  }

  ws.addEventListener("open", () => {
    const code = getFriendCode();
    registeredCode = code;
    ws.send(JSON.stringify({ type: "register", code }));
  });

  ws.addEventListener("message", (ev) => {
    try {
      const msg = JSON.parse(String(ev.data));
      dispatch(msg);
    } catch {
      /* ignore */
    }
  });

  ws.addEventListener("close", () => {
    ws = null;
    scheduleReconnect();
  });

  ws.addEventListener("error", () => {
  });
}

export function isPartySocketOpen() {
  return ws?.readyState === WebSocket.OPEN;
}