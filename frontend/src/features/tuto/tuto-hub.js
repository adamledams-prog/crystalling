import { getActiveAccountId, saveAccountSnapshot } from "../accounts/account-store.js";
import { closeHubAccountInfo } from "../hub/hub-account-info.js";
import { closeHubMenu, isHubMenuOpen, openHubMenu } from "../hub/hub-menu.js";
import {
  ensureBattleCardsReady,
  closeProfilePanel,
  openProfilePanel,
} from "../profile/profile.js";
import { isHubTutoDone, markHubTutoDone, resetHubTuto } from "./tuto-store.js";
import { formatTutoMessage, readTutoLayout } from "./tuto-layout.js";

const TUTO_URL = "./data/tuto.json";

let catalogPromise = null;
let running = false;
let layout = readTutoLayout();

function loadTutoCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(TUTO_URL, { cache: "no-cache" })
      .then((res) => (res.ok ? res.json() : { steps: [] }))
      .catch(() => ({ steps: [] }));
  }
  return catalogPromise;
}

function ensureRoot() {
  let root = document.getElementById("hub-tuto");
  if (root) return root;
  root = document.createElement("div");
  root.id = "hub-tuto";
  root.className = "hub-tuto";
  root.hidden = true;
  root.setAttribute("role", "presentation");
  document.body.append(root);
  return root;
}

function waitFrame() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}

function queryTarget(selector) {
  if (!selector) return null;
  try {
    return document.querySelector(selector);
  } catch {
    return null;
  }
}

function targetHasHole(target, lay = layout) {
  return Boolean(target && holeRect(target, lay));
}

function resolveStepTarget(step, lay = layout) {
  const primary = queryTarget(step?.target);
  if (targetHasHole(primary, lay)) return primary;
  const fallback = queryTarget(step?.fallbackTarget);
  if (targetHasHole(fallback, lay)) return fallback;
  return primary ?? fallback;
}

function holeRect(target, lay = layout) {
  if (!target) return null;
  const rect = target.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  const pad = lay.holePad;
  return {
    x: Math.max(0, rect.left - pad),
    y: Math.max(0, rect.top - pad),
    w: rect.width + pad * 2,
    h: rect.height + pad * 2,
  };
}

function setVeilMask(veil, hole, lay = layout) {
  if (!hole) {
    veil.style.maskImage = "";
    veil.style.webkitMaskImage = "";
    return;
  }
  const W = lay.width;
  const H = lay.height;
  const { x, y, w, h } = hole;
  const rx = lay.holeRadius;
  const svg = [
    "<svg xmlns='http://www.w3.org/2000/svg'",
    ` viewBox='0 0 ${W} ${H}' width='${W}' height='${H}'>`,
    "<mask id='m'>",
    `<rect width='${W}' height='${H}' fill='white'/>`,
    `<rect x='${x}' y='${y}' width='${w}' height='${h}' rx='${rx}' fill='black'/>`,
    "</mask>",
    `<rect width='${W}' height='${H}' fill='white' mask='url(#m)'/>`,
    "</svg>",
  ].join("");
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  veil.style.maskImage = url;
  veil.style.webkitMaskImage = url;
  veil.style.maskSize = "100% 100%";
  veil.style.webkitMaskSize = "100% 100%";
}

function layoutHoleLayer(layer, hole) {
  if (!hole) {
    layer.hidden = true;
    return;
  }
  layer.hidden = false;
  layer.style.left = `${hole.x}px`;
  layer.style.top = `${hole.y}px`;
  layer.style.width = `${hole.w}px`;
  layer.style.height = `${hole.h}px`;
}

function layoutShields(shields, hole, lay = layout) {
  const W = lay.width;
  const H = lay.height;
  const [top, left, right, bottom] = shields;
  if (!hole) {
    top.style.cssText = `top:0;left:0;width:${W}px;height:${H}px`;
    left.style.width = "0";
    right.style.width = "0";
    bottom.style.height = "0";
    return;
  }
  const { x, y, w, h } = hole;
  top.style.cssText = `top:0;left:0;width:${W}px;height:${y}px`;
  left.style.cssText = `top:${y}px;left:0;width:${x}px;height:${h}px`;
  right.style.cssText = `top:${y}px;left:${x + w}px;width:${Math.max(0, W - x - w)}px;height:${h}px`;
  bottom.style.cssText = `top:${y + h}px;left:0;width:${W}px;height:${Math.max(0, H - y - h)}px`;
}

function positionHint(hint, target, lay = layout) {
  hint.style.maxWidth = `${lay.hintMaxWidth}px`;
  hint.classList.remove(
    "hub-tuto__hint--center",
    "hub-tuto__hint--dock",
    "hub-tuto__hint--side-left",
    "hub-tuto__hint--side-right",
  );
  hint.style.left = "";
  hint.style.top = "";
  hint.style.right = "";
  hint.style.bottom = "";

  if (!target) {
    hint.classList.add("hub-tuto__hint--center");
    return;
  }

  if (lay.dockHint) {
    hint.classList.add("hub-tuto__hint--dock");
    return;
  }

  const rect = target.getBoundingClientRect();
  const margin = 14;
  const hintEstimatedH = 88;
  const spaceBelow = lay.height - rect.bottom;
  const spaceAbove = rect.top;
  const spaceLeft = rect.left;
  const spaceRight = lay.width - rect.right;

  if (spaceBelow >= hintEstimatedH + margin) {
    const maxLeft = lay.width - lay.hintMaxWidth - margin;
    hint.style.left = `${Math.min(maxLeft, Math.max(margin, rect.left))}px`;
    hint.style.top = `${rect.bottom + margin}px`;
    return;
  }

  if (spaceAbove >= hintEstimatedH + margin) {
    const maxLeft = lay.width - lay.hintMaxWidth - margin;
    hint.style.left = `${Math.min(maxLeft, Math.max(margin, rect.left))}px`;
    hint.style.bottom = `${lay.height - rect.top + margin}px`;
    return;
  }

  if (spaceLeft > spaceRight && spaceLeft > lay.hintMaxWidth + margin) {
    hint.classList.add("hub-tuto__hint--side-left");
    hint.style.right = `${lay.width - rect.left + margin}px`;
    hint.style.top = `${Math.min(lay.height - hintEstimatedH - margin, Math.max(margin, rect.top))}px`;
    return;
  }

  if (spaceRight > lay.hintMaxWidth + margin) {
    hint.classList.add("hub-tuto__hint--side-right");
    hint.style.left = `${rect.right + margin}px`;
    hint.style.top = `${Math.min(lay.height - hintEstimatedH - margin, Math.max(margin, rect.top))}px`;
    return;
  }

  hint.classList.add("hub-tuto__hint--dock");
}

function applyLayoutClasses(root) {
  layout = readTutoLayout();
  root.classList.toggle("hub-tuto--touch", layout.touchLike);
  root.classList.toggle("hub-tuto--portrait", layout.portrait);
  root.classList.toggle("hub-tuto--compact", layout.compactHeight || layout.narrowWidth);
}

function isProfilePanelVisible() {
  const panel = document.getElementById("profile-panel");
  return Boolean(panel && !panel.hidden);
}

function waitForHubMenuOpen() {
  return new Promise((resolve) => {
    if (isHubMenuOpen()) {
      resolve();
      return;
    }
    const panel = document.getElementById("hub-menu-panel");
    if (!panel) {
      resolve();
      return;
    }
    let settled = false;
    const obs = new MutationObserver(() => {
      if (isHubMenuOpen()) finish();
    });
    const finish = () => {
      if (settled) return;
      settled = true;
      obs.disconnect();
      resolve();
    };
    obs.observe(panel, { attributes: true, attributeFilter: ["hidden", "class"] });
    requestAnimationFrame(() => {
      if (isHubMenuOpen()) finish();
    });
  });
}

async function ensureHubMenuOpen() {
  if (!isHubMenuOpen()) openHubMenu();
  await waitForHubMenuOpen();
  await wait(220);
}

function isProfilePanelReady() {
  const panel = document.getElementById("profile-panel");
  return Boolean(
    panel && !panel.hidden && panel.classList.contains("profile-panel--open"),
  );
}

function waitForProfilePanelReady() {
  return new Promise((resolve) => {
    if (isProfilePanelReady()) {
      resolve();
      return;
    }
    const panel = document.getElementById("profile-panel");
    if (!panel) {
      resolve();
      return;
    }
    let settled = false;
    const obs = new MutationObserver(() => {
      if (isProfilePanelReady()) finish();
    });
    const finish = () => {
      if (settled) return;
      settled = true;
      obs.disconnect();
      resolve();
    };
    obs.observe(panel, { attributes: true, attributeFilter: ["hidden", "class"] });
    requestAnimationFrame(() => {
      if (isProfilePanelReady()) finish();
    });
  });
}

function waitForProfileClosed() {
  return new Promise((resolve) => {
    const panel = document.getElementById("profile-panel");
    if (!panel || panel.hidden) {
      resolve();
      return;
    }
    let settled = false;
    const obs = new MutationObserver(() => {
      if (panel.hidden) finish();
    });
    const finish = () => {
      if (settled) return;
      settled = true;
      obs.disconnect();
      resolve();
    };
    obs.observe(panel, { attributes: true, attributeFilter: ["hidden", "class"] });
  });
}

async function prepareTarget(target) {
  if (!target) return;
  try {
    target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  } catch {
    target.scrollIntoView(false);
  }
  await waitFrame();
  await waitFrame();
}

function pointInHole(x, y, hole) {
  if (!hole) return false;
  return x >= hole.x && x <= hole.x + hole.w && y >= hole.y && y <= hole.y + hole.h;
}

function waitForTargetActivate(target, getHole) {
  if (!target) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const cleanup = () => {
      target.removeEventListener("click", onTarget, true);
      document.removeEventListener("click", onDoc, true);
    };
    const done = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const onActivate = (e) => {
      if (e.target?.classList?.contains("hub-tuto__shield")) return;
      if (e.target !== target && !target.contains(e.target)) return;
      const hole = getHole();
      if (!pointInHole(e.clientX, e.clientY, hole)) return;
      done();
    };
    const onTarget = (e) => onActivate(e);
    const onDoc = (e) => {
      if (settled) return;
      onActivate(e);
    };
    target.addEventListener("click", onTarget, true);
    document.addEventListener("click", onDoc, true);
  });
}

export async function replayHubTuto() {
  if (running) return;
  resetHubTuto();
  closeHubMenu();
  closeHubAccountInfo();
  closeProfilePanel();
  const lorusPanel = document.getElementById("lorus-panel");
  if (lorusPanel && !lorusPanel.hidden) {
    lorusPanel.classList.add("hidden");
    lorusPanel.hidden = true;
  }
  window.dispatchEvent(new CustomEvent("guerre-hub-tuto-replay-request"));
  await waitFrame();
  await runHubTutoIfNeeded();
}

export async function runHubTutoIfNeeded() {
  if (running || isHubTutoDone()) return;
  const home = document.getElementById("screen-home");
  if (home?.hidden) return;

  const data = await loadTutoCatalog();
  const steps = Array.isArray(data.steps) ? data.steps : [];
  if (!steps.length) {
    markHubTutoDone();
    return;
  }

  running = true;
  void ensureBattleCardsReady();
  const root = ensureRoot();
  root.replaceChildren();
  applyLayoutClasses(root);

  const veil = document.createElement("div");
  veil.className = "hub-tuto__veil";

  const ring = document.createElement("div");
  ring.className = "hub-tuto__ring";

  const tapCue = document.createElement("span");
  tapCue.className = "hub-tuto__tap-cue";
  tapCue.setAttribute("aria-hidden", "true");
  tapCue.textContent = "👆";
  ring.append(tapCue);

  const shieldsWrap = document.createElement("div");
  shieldsWrap.className = "hub-tuto__shields";
  const shields = ["top", "left", "right", "bottom"].map(() => {
    const el = document.createElement("div");
    el.className = "hub-tuto__shield";
    shieldsWrap.append(el);
    return el;
  });

  const hint = document.createElement("div");
  hint.className = "hub-tuto__hint";
  const hintText = document.createElement("p");
  hintText.className = "hub-tuto__hint-text";
  hint.append(hintText);

  const skipBtn = document.createElement("button");
  skipBtn.type = "button";
  skipBtn.className = "hub-tuto__skip";
  skipBtn.textContent = layout.touchLike ? "Passer" : "Passer le tuto";

  root.append(veil, ring, shieldsWrap, hint, skipBtn);

  let stepIndex = 0;
  let focusTarget = null;
  let lastHole = null;
  let teardown = () => {};

  const setFocusTarget = (el) => {
    focusTarget?.classList.remove("hub-tuto-target-active");
    focusTarget = el;
    focusTarget?.classList.add("hub-tuto-target-active");
  };

  const setPaused = (paused) => {
    root.classList.toggle("hub-tuto--paused", paused);
  };

  const getHole = () => {
    const step = steps[stepIndex];
    const target = resolveStepTarget(step);
    return holeRect(target);
  };

  const reposition = () => {
    applyLayoutClasses(root);
    const step = steps[stepIndex];
    const target = resolveStepTarget(step);
    setFocusTarget(target);
    const hole = holeRect(target);
    lastHole = hole;
    setVeilMask(veil, hole);
    layoutHoleLayer(ring, hole);
    layoutShields(shields, hole);
    positionHint(hint, target);
    tapCue.hidden = !layout.touchLike || !hole;
  };

  const finish = () => {
    teardown();
    setFocusTarget(null);
    closeHubMenu();
    root.hidden = true;
    root.classList.remove("hub-tuto--on", "hub-tuto--paused", "hub-tuto--touch", "hub-tuto--portrait", "hub-tuto--compact");
    document.body.classList.remove("hub-tuto-open");
    running = false;
    markHubTutoDone();
    const id = getActiveAccountId();
    if (id) saveAccountSnapshot(id);
  };

  const runStep = async (index) => {
    const step = steps[index];
    if (!step) {
      finish();
      return;
    }
    stepIndex = index;
    layout = readTutoLayout();

    if (step.closeHubMenu) closeHubMenu();
    else if (step.openHubMenu) await ensureHubMenuOpen();

    await waitFrame();
    if (step.openHubMenu) {
      const lorusBtn = queryTarget(step.target);
      if (lorusBtn) {
        try {
          lorusBtn.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        } catch {
          lorusBtn.scrollIntoView(false);
        }
      }
    }
    let target = resolveStepTarget(step);
    await prepareTarget(target);

    hintText.innerHTML = formatTutoMessage(step.message || "", layout);
    skipBtn.textContent = layout.touchLike ? "Passer" : "Passer le tuto";
    setPaused(false);
    reposition();
    if (!lastHole && step.openHubMenu) {
      await ensureHubMenuOpen();
      target = resolveStepTarget(step);
      await prepareTarget(target);
      reposition();
    }

    if (!target || !lastHole) {
      finish();
      return;
    }

    await waitForTargetActivate(target, () => lastHole ?? getHole());

    if (step.closeHubMenu) {
      await ensureHubMenuOpen();
    }

    if (step.thenWaitProfileClose) {
      setPaused(true);
      setFocusTarget(null);
      await waitFrame();
      if (!isProfilePanelVisible()) {
        await openProfilePanel();
      }
      await waitForProfilePanelReady();
      await waitForProfileClosed();
      /* Reste en pause jusqu’à l’étape suivante (évite flou + consigne profil après fermeture). */
    }

    if (step.finish) {
      finish();
      return;
    }

    await runStep(index + 1);
  };

  const onViewportChange = () => reposition();
  window.addEventListener("resize", onViewportChange, { passive: true });
  window.addEventListener("scroll", onViewportChange, { passive: true, capture: true });
  window.visualViewport?.addEventListener("resize", onViewportChange, { passive: true });
  window.visualViewport?.addEventListener("scroll", onViewportChange, { passive: true });

  skipBtn.addEventListener("click", () => finish());

  teardown = () => {
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("scroll", onViewportChange, true);
    window.visualViewport?.removeEventListener("resize", onViewportChange);
    window.visualViewport?.removeEventListener("scroll", onViewportChange);
  };

  root.hidden = false;
  document.body.classList.add("hub-tuto-open");
  requestAnimationFrame(() => root.classList.add("hub-tuto--on"));

  await runStep(0);

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (root.hidden) {
        observer.disconnect();
        resolve();
      }
    });
    observer.observe(root, { attributes: true, attributeFilter: ["hidden"] });
  });
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}