import breaksData from "./data/school-breaks-fr.json";

/** a = moyen âge, b = cyberpunk, c = feu de camp (vacances / week-end). */
const CLASSES = {
  medieval: "sync-screen--a",
  cyberpunk: "sync-screen--b",
  campfire: "sync-screen--c",
};

/** Date locale Europe/Paris (YYYY-MM-DD). */
export function localDateIso(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: breaksData.meta?.timezone || "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Samedi / dimanche (Paris). */
export function isWeekend(date = new Date()) {
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: breaksData.meta?.timezone || "Europe/Paris",
    weekday: "short",
  }).format(date);
  return wd === "Sat" || wd === "Sun";
}

function inInclusiveRange(iso, start, end) {
  return iso >= start && iso <= end;
}

function activeSchoolZone() {
  return String(breaksData.meta?.schoolZone || "B").toUpperCase();
}

function breakAppliesToPlayer(b) {
  const zone = activeSchoolZone();
  const bz = String(b.zone || "all").toUpperCase();
  return bz === "ALL" || bz === zone;
}

/** Vacances selon la zone du joueur (+ périodes communes « all »). */
export function isSchoolVacationDay(date = new Date()) {
  const iso = localDateIso(date);
  return breaksData.breaks.some(
    (b) => breakAppliesToPlayer(b) && inInclusiveRange(iso, b.start, b.end)
  );
}

export function isPublicHoliday(date = new Date()) {
  const iso = localDateIso(date);
  return breaksData.publicHolidays.includes(iso);
}

/** Week-end, vacances scolaires ou jour férié (pas de cours). */
export function isRelaxPeriod(date = new Date()) {
  return isWeekend(date) || isSchoolVacationDay(date) || isPublicHoliday(date);
}

/**
 * Choisit la variante d'écran de chargement.
 * @returns {"sync-screen--a"|"sync-screen--b"|"sync-screen--c"}
 */
export function pickLoadScreenClass(date = new Date()) {
  const relax = isRelaxPeriod(date);
  const rules = breaksData.meta?.rules;
  const r = Math.random();

  if (relax) {
    const pCamp = rules?.onRelax?.c ?? 0.9;
    if (r < pCamp) return CLASSES.campfire;
    return r < pCamp + (1 - pCamp) / 2 ? CLASSES.medieval : CLASSES.cyberpunk;
  }

  return r < 0.5 ? CLASSES.medieval : CLASSES.cyberpunk;
}

const VARIANT_CLASSES = Object.values(CLASSES);

export function applyLoadScreenVariant(screenEl, date = new Date()) {
  if (!screenEl) return pickLoadScreenClass(date);
  const cls = pickLoadScreenClass(date);
  screenEl.classList.remove(...VARIANT_CLASSES);
  screenEl.classList.add(cls);
  return cls;
}

export function getLoadScreenAgendaMeta() {
  return breaksData.meta;
}