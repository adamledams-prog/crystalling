let playing = false;
let root = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.className = "skin-reveal";
  root.id = "skin-reveal";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Nouveau skin débloqué");
  root.innerHTML = `
    <div class="skin-reveal__backdrop"></div>
    <div class="skin-reveal__curtain skin-reveal__curtain--left"></div>
    <div class="skin-reveal__curtain skin-reveal__curtain--right"></div>
    <div class="skin-reveal__spotlight"></div>
    <div class="skin-reveal__stars" aria-hidden="true"></div>
    <div class="skin-reveal__mask" aria-hidden="true">🎭</div>
    <div class="skin-reveal__stage">
      <div class="skin-reveal__rings" aria-hidden="true">
        <span></span><span></span><span></span>
      </div>
      <img class="skin-reveal__hero" alt="" draggable="false" />
      <div class="skin-reveal__shine" aria-hidden="true"></div>
    </div>
    <div class="skin-reveal__text">
      <p class="skin-reveal__badge">NOUVEAU SKIN</p>
      <h2 class="skin-reveal__name"></h2>
      <p class="skin-reveal__rarity"></p>
    </div>
    <div class="skin-reveal__flash"></div>
  `;
  const stars = root.querySelector(".skin-reveal__stars");
  for (let i = 0; i < 22; i++) {
    const star = document.createElement("span");
    star.style.setProperty("--i", String(i));
    star.style.setProperty("--x", `${8 + ((i * 37) % 84)}%`);
    star.style.setProperty("--y", `${8 + ((i * 53) % 78)}%`);
    stars?.append(star);
  }
  document.body.append(root);
  return root;
}

export function isSkinRevealPlaying() {
  return playing;
}

function preloadSkinImage(url) {
  if (!url) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}

export async function playSkinReveal({
  name,
  src,
  pixelSrc,
  rarity = "legendary",
  accent = "",
  cutout = false,
  animation = "",
}) {
  let spins = 0;
  while (playing && spins < 120) {
    await wait(50);
    spins += 1;
  }
  playing = true;
  const el = ensureRoot();
  const hero = el.querySelector(".skin-reveal__hero");
  const nameEl = el.querySelector(".skin-reveal__name");
  const rarityEl = el.querySelector(".skin-reveal__rarity");
  const imageSrc = src || pixelSrc || "";

  await preloadSkinImage(imageSrc);

  if (accent) el.dataset.skinAccent = accent;
  else delete el.dataset.skinAccent;

  if (hero) {
    hero.src = imageSrc;
    hero.classList.toggle("skin-reveal__hero--pixel", Boolean(pixelSrc && imageSrc === pixelSrc));
    hero.classList.toggle("lorus-skin-cutout", Boolean(cutout));
    hero.classList.toggle("skin-reveal__hero--cutout", Boolean(cutout));
    if (accent) hero.dataset.skinAccent = accent;
    else delete hero.dataset.skinAccent;
    [...hero.classList].forEach((cls) => {
      if (cls.startsWith("skin-reveal__hero--anim-")) hero.classList.remove(cls);
    });
    if (animation) hero.classList.add(`skin-reveal__hero--anim-${animation}`);
  }
  if (nameEl) nameEl.textContent = name || "Skin";
  if (rarityEl) {
    const secret = rarity === "secret";
    rarityEl.textContent = secret ? "SECRET" : "LÉGENDAIRE";
    rarityEl.dataset.rarity = secret ? "secret" : "legendary";
  }

  el.classList.remove("skin-reveal--active", "skin-reveal--out");
  el.hidden = false;
  document.body.classList.add("skin-reveal-open");
  void el.offsetWidth;
  el.classList.add("skin-reveal--active");

  try {
    navigator.vibrate?.([15, 55, 25, 80, 35]);
  } catch {
    /* vibration non disponible */
  }

  await wait(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 850 : 3100);
  el.classList.add("skin-reveal--out");
  await wait(380);
  el.hidden = true;
  el.classList.remove("skin-reveal--active", "skin-reveal--out");
  document.body.classList.remove("skin-reveal-open");
  playing = false;
}
