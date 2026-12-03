/** Profils publics par code ami — partagés entre onglets / slots en dev local. */
const STORAGE_DIRECTORY = "guerre_profile_directory";
const BC_NAME = "guerre-profile-directory";

let bc = null;

function readDirectoryRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_DIRECTORY);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function writeDirectory(data) {
  localStorage.setItem(STORAGE_DIRECTORY, JSON.stringify(data));
}

function upsertDirectoryEntry(code, pseudo, battleCardId) {
  if (!/^\d{4}$/.test(code)) return;
  const clean = String(pseudo ?? "").trim();
  if (clean.length < 2) return;
  const dir = readDirectoryRaw();
  dir[code] = {
    pseudo: clean.slice(0, 24),
    battleCardId: battleCardId || dir[code]?.battleCardId || "cubes-violet",
    updatedAt: Date.now(),
  };
  writeDirectory(dir);
}

export function getPublicProfile(code) {
  const row = readDirectoryRaw()[code];
  if (!row?.pseudo) return null;
  return row;
}

export function registerOwnPublicProfile({ code, pseudo, battleCardId }) {
  upsertDirectoryEntry(code, pseudo, battleCardId);
  try {
    const channel = new BroadcastChannel(BC_NAME);
    channel.postMessage({ type: "profile", code, pseudo, battleCardId });
    channel.close();
  } catch {
    /* ignore */
  }
}

export function initProfileDirectorySync() {
  if (typeof BroadcastChannel === "undefined") return;
  if (bc) return;
  bc = new BroadcastChannel(BC_NAME);
  bc.addEventListener("message", (ev) => {
    const d = ev.data;
    if (d?.type !== "profile" || !d.code) return;
    upsertDirectoryEntry(d.code, d.pseudo, d.battleCardId);
  });
}