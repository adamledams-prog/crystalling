import {
  VERSION_KEY,
  BUILD_KEY,
  PENDING_MAINTENANCE_KEY,
  fetchAppVersion,
  registerAndCheckSw,
  clearAppCaches,
  storeClientVersion,
} from "./app-update.js";

const MAINTENANCE_MIN_MS = 14_000;
const MAINTENANCE_MAX_MS = 180_000;

const DEPLOY_PHASES = [
  { label: "Connexion aux serveurs…", weight: 8 },
  { label: "Analyse du patch…", weight: 12 },
  { label: "Téléchargement du nouveau code…", weight: 32 },
  { label: "Nettoyage de l’ancienne version…", weight: 22 },
  { label: "Installation sur ton appareil…", weight: 18 },
  { label: "Redémarrage du jeu…", weight: 8 },
];

let maintenanceUi = null;

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function evaluateVersionState(remote) {
  if (!remote?.id) return { kind: "unknown" };
  if (remote.maintenance?.active) {
    return {
      kind: "server_maintenance",
      remote,
      title: remote.maintenance.title || "Maintenance",
      message:
        remote.maintenance.message ||
        "Le jeu est en maintenance. Réessaie dans quelques minutes.",
    };
  }

  const localId = localStorage.getItem(VERSION_KEY);
  const localBuild = Number(localStorage.getItem(BUILD_KEY) || 0);
  const minBuild = Number(remote.minBuild ?? 0);
  const remoteBuild = Number(remote.build ?? 0);
  const bundledId = document.querySelector('meta[name="guerre-app-id"]')?.content?.trim();
  const pending = sessionStorage.getItem(PENDING_MAINTENANCE_KEY) === "1";

  const bundledStale = Boolean(bundledId && bundledId !== remote.id);
  const idMismatch = Boolean(localId && localId !== remote.id);
  const underMin = minBuild > 0 && localBuild > 0 && localBuild < minBuild;

  if (bundledStale || idMismatch || underMin || pending) {
    return {
      kind: "deploy",
      remote,
      label: remote.label || remote.id,
    };
  }

  if (!localId) {
    storeClientVersion(remote);
  }

  return { kind: "ok", remote };
}

export function initMaintenanceUi() {
  maintenanceUi = {
    screen: document.getElementById("sync-screen"),
    title: document.getElementById("sync-title"),
    phase: document.getElementById("sync-phase"),
    pct: document.getElementById("sync-pct"),
    bar: document.getElementById("sync-bar-fill"),
    serverScreen: document.getElementById("server-maintenance-screen"),
    serverTitle: document.getElementById("server-maintenance-title"),
    serverMessage: document.getElementById("server-maintenance-message"),
  };
}

function setProgress(pct, phaseLabel) {
  const value = Math.min(100, Math.max(0, Math.round(pct)));
  if (maintenanceUi?.pct) maintenanceUi.pct.textContent = `${value}%`;
  if (maintenanceUi?.bar) maintenanceUi.bar.style.width = `${value}%`;
  if (maintenanceUi?.screen) maintenanceUi.screen.setAttribute("aria-valuenow", String(value));
  if (phaseLabel && maintenanceUi?.phase) maintenanceUi.phase.textContent = phaseLabel;
}

function enterMaintenanceChrome(title, sub) {
  document.body.classList.add("boot-loading", "maintenance-active");
  maintenanceUi?.screen?.classList.add("sync-screen--maintenance");
  if (maintenanceUi?.title) {
    maintenanceUi.title.hidden = false;
    maintenanceUi.title.textContent = title || "Maintenance";
  }
  if (maintenanceUi?.phase) {
    maintenanceUi.phase.hidden = false;
    maintenanceUi.phase.textContent = sub || DEPLOY_PHASES[0].label;
  }
}

export function showServerMaintenance(state) {
  initMaintenanceUi();
  document.body.classList.add("boot-loading", "maintenance-active", "server-maintenance-active");
  if (maintenanceUi?.serverScreen) {
    maintenanceUi.serverScreen.hidden = false;
    maintenanceUi.serverScreen.removeAttribute("hidden");
  }
  if (maintenanceUi?.serverTitle) {
    maintenanceUi.serverTitle.textContent = state.title || "Maintenance";
  }
  if (maintenanceUi?.serverMessage) {
    maintenanceUi.serverMessage.textContent =
      state.message || "Le jeu revient bientôt. Laisse l’app ouverte ou réessaie plus tard.";
  }
  maintenanceUi?.screen?.classList.add("sync-screen--hidden");
}

const WARM_PATCH_URLS = [
  "./",
  "./index.html",
  "./version.json",
  "./sw.js",
  "./images/persos/persos.json",
  "./data/skins.json",
  "./data/platine.json",
];

async function downloadPatchAssets(onProgress) {
  let done = 0;
  const total = WARM_PATCH_URLS.length;
  await Promise.allSettled(
    WARM_PATCH_URLS.map(async (url) => {
      try {
        await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" });
      } finally {
        done += 1;
        onProgress(done / total);
      }
    }),
  );
}

async function waitForSwUpdate(reg, timeoutMs) {
  if (!reg) return;
  if (reg.waiting) return;

  await new Promise((resolve) => {
    const onFound = (worker) => {
      worker.addEventListener(
        "statechange",
        () => {
          if (worker.state === "installed") {
            reg.removeEventListener("updatefound", onUpdateFound);
            resolve();
          }
        },
        { once: false },
      );
    };
    const onUpdateFound = () => {
      if (reg.installing) onFound(reg.installing);
      else if (reg.waiting) resolve();
    };
    reg.addEventListener("updatefound", onUpdateFound);
    setTimeout(() => {
      reg.removeEventListener("updatefound", onUpdateFound);
      resolve();
    }, timeoutMs);
  });
}

async function activateWaitingWorker(reg) {
  if (!reg?.waiting) return;
  reg.waiting.postMessage({ type: "SKIP_WAITING" });
  await new Promise((resolve) => {
    if (!("serviceWorker" in navigator)) {
      resolve();
      return;
    }
    const onChange = () => resolve();
    navigator.serviceWorker.addEventListener("controllerchange", onChange, { once: true });
    setTimeout(resolve, 2500);
  });
}

/**
 * Mise à jour complète façon « maintenance » : télécharge, vide le cache, active le SW, recharge.
 * @returns {Promise<boolean>} true si la page va se recharger
 */
export async function runDeploymentMaintenance({ remote: remoteIn } = {}) {
  initMaintenanceUi();
  const t0 = performance.now();
  enterMaintenanceChrome("Maintenance", DEPLOY_PHASES[0].label);

  const remote = remoteIn || (await fetchAppVersion());
  let workPct = 0;

  const totalWeight = DEPLOY_PHASES.reduce((s, p) => s + p.weight, 0);
  let phaseIndex = 0;

  const advancePhaseVisual = () => {
    const elapsed = performance.now() - t0;
    const timePct = Math.min(88, (elapsed / MAINTENANCE_MIN_MS) * 88);
    const phase = DEPLOY_PHASES[Math.min(phaseIndex, DEPLOY_PHASES.length - 1)];
    let stacked = 0;
    for (let i = 0; i < phaseIndex; i += 1) stacked += DEPLOY_PHASES[i].weight;
    const phaseSlice = (phase.weight * workPct) / totalWeight;
    const pct = Math.min(95, timePct, ((stacked + phaseSlice) / totalWeight) * 92);
    setProgress(pct, phase.label);
  };

  const timer = setInterval(advancePhaseVisual, 120);

  const work = (async () => {
    phaseIndex = 0;
    const reg = await registerAndCheckSw();
    phaseIndex = 1;
    if (reg) await reg.update();
    phaseIndex = 2;
    workPct = 0.2;
    await downloadPatchAssets((frac) => {
      workPct = 0.2 + frac * 0.45;
    });
    phaseIndex = 3;
    await clearAppCaches();
    if (reg) reg.active?.postMessage?.({ type: "CLEAR_CACHES" });
    workPct = 0.72;
    phaseIndex = 4;
    await waitForSwUpdate(reg, 90_000);
    if (reg) await reg.update();
    await activateWaitingWorker(reg);
    workPct = 0.95;
    phaseIndex = 5;
    if (remote) storeClientVersion(remote);
    sessionStorage.removeItem(PENDING_MAINTENANCE_KEY);
  })();

  const minWait = wait(MAINTENANCE_MIN_MS);
  const maxWait = wait(MAINTENANCE_MAX_MS);
  await Promise.race([
    Promise.all([work, minWait]).then(() => "done"),
    maxWait.then(() => "timeout"),
  ]);

  clearInterval(timer);
  setProgress(100, "C’est parti !");

  sessionStorage.setItem("guerre_sync_reloaded", "1");
  await wait(500);
  location.reload();
  return true;
}

export async function probeMaintenanceOnBoot() {
  const remote = await fetchAppVersion();
  const state = evaluateVersionState(remote);
  return { remote, state };
}