export const VERSION_URL = "./version.json";
export const VERSION_KEY = "guerre_app_version";
export const BUILD_KEY = "guerre_app_build";
export const PENDING_MAINTENANCE_KEY = "guerre_pending_maintenance";
const RELOAD_FLAG = "guerre_sync_reloaded";
const CHECK_INTERVAL_MS = 60_000;

export async function fetchAppVersion() {
  try {
    const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getSwRegistration() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? null;
  } catch {
    return null;
  }
}

function isLocalDevHost() {
  const h = location.hostname;
  return h === "localhost" || h === "127.0.0.1";
}

export async function registerAndCheckSw() {
  if (!("serviceWorker" in navigator)) return null;
  const params = new URLSearchParams(location.search);
  if (isLocalDevHost() && params.get("pwa") !== "1") {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.unregister();
    } catch {
      /* ignore */
    }
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    await reg.update();
    await navigator.serviceWorker.ready;
    return reg;
  } catch (err) {
    console.warn("Service worker:", err);
    return null;
  }
}

/** true si le JSON distant ne correspond pas à la version enregistrée en local */
export function storeClientVersion(remote) {
  if (!remote?.id) return;
  localStorage.setItem(VERSION_KEY, remote.id);
  if (remote.build != null) {
    localStorage.setItem(BUILD_KEY, String(Math.floor(Number(remote.build) || 0)));
  }
}

export function isRemoteVersionNewer(remote) {
  if (!remote?.id) return false;
  const local = localStorage.getItem(VERSION_KEY);
  return Boolean(local && local !== remote.id);
}

export async function probeAppUpdate() {
  const { evaluateVersionState } = await import("./app-maintenance.js");
  const reg = await getSwRegistration();
  if (reg) await reg.update();

  const remote = await fetchAppVersion();
  const state = evaluateVersionState(remote);
  const waiting = Boolean(reg?.waiting);

  return {
    available: state.kind === "deploy" || state.kind === "server_maintenance" || waiting,
    label: remote?.label || remote?.id || "",
    remoteId: remote?.id || null,
    waiting,
    state,
    remote,
  };
}

export async function clearAppCaches() {
  if (!("caches" in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.map((k) => caches.delete(k)));
}

export async function applyAppUpdate() {
  const { runDeploymentMaintenance } = await import("./app-maintenance.js");
  const remote = await fetchAppVersion();
  await runDeploymentMaintenance({ remote });
}

/**
 * Au démarrage : enregistre la version et recharge une fois si le déploiement a changé.
 */
/** @deprecated — remplacé par la maintenance au boot */
export async function syncVersionOnBoot() {
  return false;
}

function setUpdateBannerVisible(show, label) {
  const banner = document.getElementById("update-banner");
  const text = document.getElementById("update-banner-text");
  if (!banner) return;

  if (show) {
    const detail = label ? ` (${label})` : "";
    if (text) text.textContent = `Nouvelle version disponible${detail} — récupère les derniers changements.`;
    banner.classList.remove("hidden");
    banner.hidden = false;
  } else {
    banner.classList.add("hidden");
    banner.hidden = true;
  }
}

async function runUpdateProbe() {
  const state = await probeAppUpdate();
  if (state.state?.kind === "server_maintenance") {
    const { showServerMaintenance } = await import("./app-maintenance.js");
    showServerMaintenance(state.state);
    setUpdateBannerVisible(false);
    return state;
  }
  const deploy = state.state?.kind === "deploy" || state.waiting;
  setUpdateBannerVisible(deploy, state.label);
  const text = document.getElementById("update-banner-text");
  if (text && deploy) {
    text.textContent = `Maintenance requise (${state.label || "nouvelle version"}) — télécharge et installe le dernier patch.`;
  }
  return state;
}

export function initAppUpdateUi() {
  const btnApply = document.getElementById("btn-apply-update");
  const btnCheck = document.getElementById("btn-check-update");

  btnApply?.addEventListener("click", async () => {
    btnApply.disabled = true;
    const prev = btnApply.textContent;
    btnApply.textContent = "Maintenance…";
    try {
      await registerAndCheckSw();
      await applyAppUpdate();
    } finally {
      btnApply.disabled = false;
      btnApply.textContent = prev;
    }
  });

  btnCheck?.addEventListener("click", async () => {
    btnCheck.disabled = true;
    try {
      const state = await runUpdateProbe();
      if (state.available) {
        setUpdateBannerVisible(true, state.label);
      } else {
        setUpdateBannerVisible(false);
        btnCheck.setAttribute("title", "Tu es à jour");
        setTimeout(() => btnCheck.setAttribute("title", "Mettre à jour l'app"), 2000);
      }
    } finally {
      btnCheck.disabled = false;
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") runUpdateProbe();
  });

  runUpdateProbe();
  setInterval(runUpdateProbe, CHECK_INTERVAL_MS);
}