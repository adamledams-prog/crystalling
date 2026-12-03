/**
 * Fanfare des Remparts — mini jingle de lancement Guerre (synthèse Web Audio).
 *
 * Idée créative (pas style Supercell) :
 * - Ouverture « écarte tes cartes » (bruit court),
 * - Puis rythme type galop / hemiola 3+2 (approche de l’arène),
 * - 4 notes de herald médiéval (pentatonique mineure → tierce majeure),
 * - Cloche de tour en fin (résolution royale).
 *
 * Supercell = marche joyeuse 8èmes régulières, tout majeur, pop brass.
 * Ici = syncopes, percussions graves, timbre « cour de château ».
 */

const STORAGE_SOUND_ON = "guerre_launch_sound_on";
const SESSION_PLAYED = "guerre_launch_fanfare_session";

let audioCtx = null;
let pendingAfterUnlock = false;
let unlockHooked = false;

export function isLaunchSoundEnabled() {
  try {
    const v = localStorage.getItem(STORAGE_SOUND_ON);
    if (v === "0") return false;
  } catch {
    /* ignore */
  }
  return true;
}

export function setLaunchSoundEnabled(on) {
  try {
    localStorage.setItem(STORAGE_SOUND_ON, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function prefersReducedSound() {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false
  );
}

function getCtx() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audioCtx = new Ctx();
  return audioCtx;
}

export async function unlockLaunchAudio() {
  const ctx = getCtx();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === "running";
}

function hookUnlockOnGesture() {
  if (unlockHooked) return;
  unlockHooked = true;
  const once = async () => {
    const ok = await unlockLaunchAudio();
    if (ok && pendingAfterUnlock) {
      pendingAfterUnlock = false;
      void playLaunchFanfare({ force: true });
    }
  };
  document.addEventListener("pointerdown", once, { once: true, passive: true });
  document.addEventListener("keydown", once, { once: true });
}

/** À appeler quand le chargement atteint 100 % — joue si l’audio est débloqué. */
export function queueLaunchFanfareAfterBoot() {
  if (!isLaunchSoundEnabled() || prefersReducedSound()) return;
  try {
    if (sessionStorage.getItem(SESSION_PLAYED) === "1") return;
  } catch {
    /* ignore */
  }
  hookUnlockOnGesture();
  void playLaunchFanfare();
}

function env(ctx, t0, attack, decay, peak = 1) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  return g;
}

function playKick(ctx, dest, t, { level = 0.55, pitch = 95 } = {}) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(pitch, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
  const g = env(ctx, t, 0.004, 0.14, level);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.16);
}

function playHeraldNote(ctx, dest, t, freq, { dur = 0.09, level = 0.22 } = {}) {
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(freq, t);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2200, t);
  filter.Q.value = 0.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(filter);
  filter.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function playBell(ctx, dest, t, freqs, level = 0.18) {
  for (const f of freqs) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    const g = env(ctx, t, 0.006, 0.7, level / freqs.length);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.85);
  }
}

function playCardSwipe(ctx, dest, t) {
  const len = Math.floor(ctx.sampleRate * 0.055);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2800;
  filter.Q.value = 0.9;
  const g = env(ctx, t, 0.002, 0.05, 0.12);
  src.connect(filter);
  filter.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + 0.06);
}

/**
 * Joue la fanfare une fois par session (sauf force: true).
 * @returns {Promise<boolean>}
 */
export async function playLaunchFanfare({ force = false } = {}) {
  if (!isLaunchSoundEnabled() || prefersReducedSound()) return false;

  if (!force) {
    try {
      if (sessionStorage.getItem(SESSION_PLAYED) === "1") return false;
    } catch {
      /* ignore */
    }
  }

  const ctx = getCtx();
  if (!ctx) return false;
  if (ctx.state !== "running") {
    pendingAfterUnlock = true;
    hookUnlockOnGesture();
    return false;
  }

  const master = ctx.createGain();
  master.gain.value = 0.85;
  master.connect(ctx.destination);

  const t0 = ctx.currentTime + 0.02;
  const step = 0.11;

  playCardSwipe(ctx, master, t0);
  playKick(ctx, master, t0 + step * 1, { level: 0.5, pitch: 100 });
  playKick(ctx, master, t0 + step * 2.1, { level: 0.42, pitch: 92 });
  playKick(ctx, master, t0 + step * 3.2, { level: 0.62, pitch: 88 });

  const notes = [293.66, 329.63, 392.0, 440.0];
  notes.forEach((f, i) => {
    playHeraldNote(ctx, master, t0 + step * (3.6 + i * 0.78), f, {
      dur: i === 3 ? 0.16 : 0.085,
      level: 0.2 + i * 0.02,
    });
  });

  playKick(ctx, master, t0 + step * 7.2, { level: 0.38, pitch: 96 });
  playKick(ctx, master, t0 + step * 8.1, { level: 0.48, pitch: 90 });
  playBell(ctx, master, t0 + step * 8.9, [880, 1318.5, 1760], 0.2);

  try {
    sessionStorage.setItem(SESSION_PLAYED, "1");
  } catch {
    /* ignore */
  }

  return true;
}

/** Tension avant l’éclat du coffre. */
export async function playChestChargeRumble() {
  if (!isLaunchSoundEnabled() || prefersReducedSound()) return;
  const ok = await unlockLaunchAudio();
  if (!ok) return;
  const ctx = getCtx();
  if (!ctx || ctx.state !== "running") return;

  const master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.01;
  playKick(ctx, master, t0, { level: 0.28, pitch: 58 });
  playKick(ctx, master, t0 + 0.09, { level: 0.22, pitch: 64 });
  playKick(ctx, master, t0 + 0.19, { level: 0.32, pitch: 52 });
}

/** Ouverture coffre — coup + montée de clochettes. */
export async function playChestOpenSting() {
  if (!isLaunchSoundEnabled() || prefersReducedSound()) return;
  const ok = await unlockLaunchAudio();
  if (!ok) return;
  const ctx = getCtx();
  if (!ctx || ctx.state !== "running") return;

  const master = ctx.createGain();
  master.gain.value = 0.72;
  master.connect(ctx.destination);

  const t0 = ctx.currentTime + 0.01;
  playKick(ctx, master, t0, { level: 0.42, pitch: 72 });
  playCardSwipe(ctx, master, t0 + 0.08);

  const sparkle = [523.25, 659.25, 783.99, 987.77, 1174.66];
  sparkle.forEach((f, i) => {
    playHeraldNote(ctx, master, t0 + 0.32 + i * 0.052, f, {
      dur: i === sparkle.length - 1 ? 0.18 : 0.09,
      level: 0.14 + i * 0.018,
    });
  });
  playBell(ctx, master, t0 + 0.58, [660, 990, 1318.5], 0.16);
}