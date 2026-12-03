/**
 * Dev local uniquement : ?slot=1…9 isole la sauvegarde (plusieurs onglets = plusieurs joueurs).
 * Ex. http://localhost:5173/?slot=1 et http://localhost:5173/?slot=2
 */
function isLocalDevHost() {
  const h = location.hostname;
  return h === "localhost" || h === "127.0.0.1";
}

function resolveDevSlot() {
  if (!isLocalDevHost()) return null;
  const fromUrl = new URLSearchParams(location.search).get("slot");
  if (fromUrl && /^[1-9]$/.test(fromUrl)) {
    sessionStorage.setItem("guerre_dev_slot", fromUrl);
    return fromUrl;
  }
  const saved = sessionStorage.getItem("guerre_dev_slot");
  return saved && /^[1-9]$/.test(saved) ? saved : null;
}

export function applyDevStorageSlot() {
  const slot = resolveDevSlot();
  if (!slot) return null;

  const prefix = `dev${slot}:`;
  const orig = {
    getItem: localStorage.getItem.bind(localStorage),
    setItem: localStorage.setItem.bind(localStorage),
    removeItem: localStorage.removeItem.bind(localStorage),
  };

  const sharedKeys = new Set(["guerre_profile_directory"]);
  const mapKey = (key) => {
    if (typeof key !== "string") return key;
    if (sharedKeys.has(key)) return key;
    if (key.startsWith("guerre_")) return prefix + key;
    return key;
  };

  localStorage.getItem = (key) => orig.getItem(mapKey(key));
  localStorage.setItem = (key, value) => orig.setItem(mapKey(key), value);
  localStorage.removeItem = (key) => orig.removeItem(mapKey(key));

  const ssOrig = {
    getItem: sessionStorage.getItem.bind(sessionStorage),
    setItem: sessionStorage.setItem.bind(sessionStorage),
    removeItem: sessionStorage.removeItem.bind(sessionStorage),
  };

  sessionStorage.getItem = (key) =>
    typeof key === "string" && key.startsWith("guerre_")
      ? ssOrig.getItem(prefix + key)
      : ssOrig.getItem(key);
  sessionStorage.setItem = (key, value) => {
    if (typeof key === "string" && key.startsWith("guerre_")) ssOrig.setItem(prefix + key, value);
    else ssOrig.setItem(key, value);
  };
  sessionStorage.removeItem = (key) => {
    if (typeof key === "string" && key.startsWith("guerre_")) ssOrig.removeItem(prefix + key);
    else ssOrig.removeItem(key);
  };

  document.documentElement.dataset.guerreDevSlot = slot;
  return slot;
}