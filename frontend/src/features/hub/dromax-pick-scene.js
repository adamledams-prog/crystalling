import { LorusSparkBurst, lorusReducedMotion } from "./lorus-neon-sparks.js";

/** @type {{ sparks: LorusSparkBurst | null, host: HTMLElement | null }} */
const state = { sparks: null, host: null };

function buildSceneRoot() {
  const root = document.createElement("div");
  root.className = "dromax-scene dromax-scene--on";
  root.setAttribute("aria-hidden", "true");

  const aurora = document.createElement("div");
  aurora.className = "dromax-scene__aurora";

  const rays = document.createElement("div");
  rays.className = "dromax-scene__rays";

  const canvas = document.createElement("canvas");
  canvas.className = "dromax-scene__canvas";

  const flash = document.createElement("div");
  flash.className = "dromax-scene__flash";

  const scan = document.createElement("div");
  scan.className = "dromax-scene__scan";

  root.append(aurora, rays, canvas, flash, scan);
  return { root, canvas, flash };
}

function ensureScene(host) {
  let scene = host.querySelector(".dromax-scene");
  if (scene) return scene;

  const { root, canvas } = buildSceneRoot();
  host.append(root);
  state.sparks = new LorusSparkBurst(canvas);
  state.host = host;
  return root;
}

export function openDromaxPickScene() {
  const host = document.getElementById("dromax-scene-host");
  if (!host) return;

  host.classList.add("dromax-scene-host--live");
  const scene = ensureScene(host);
  scene.classList.add("dromax-scene--live");

  requestAnimationFrame(() => {
    const flash = scene.querySelector(".dromax-scene__flash");
    flash?.classList.remove("dromax-scene__flash--prime");
    if (!lorusReducedMotion()) {
      flash?.classList.add("dromax-scene__flash--prime");
      window.setTimeout(() => flash?.classList.remove("dromax-scene__flash--prime"), 480);
    }
    state.sparks?.resize();
    state.sparks?.startAmbient();
  });

  const onResize = () => state.sparks?.resize();
  host._dromaxResize = onResize;
  window.addEventListener("resize", onResize);
}

export function closeDromaxPickScene() {
  const host = document.getElementById("dromax-scene-host");
  if (host?._dromaxResize) {
    window.removeEventListener("resize", host._dromaxResize);
    host._dromaxResize = null;
  }
  state.sparks?.stop();
  host?.classList.remove("dromax-scene-host--live");
  host?.querySelector(".dromax-scene")?.classList.remove("dromax-scene--live");
}

export function burstDromaxPickSparks(count = 48) {
  if (lorusReducedMotion()) return;
  state.sparks?.burstAgain(count);
}