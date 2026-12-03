/** Routes URL ↔ écrans (SPA vanilla, équivalent léger à React Router). */

export const SCREEN_PATH = {
  onboarding: "/",
  home: "/hub",
  shop: "/boutique",
  platine: "/platine",
  friends: "/amis",
  play: "/partie",
  partyRoom: "/salle",
};

const PATH_SCREEN = Object.fromEntries(
  Object.entries(SCREEN_PATH).map(([screen, path]) => [path, screen])
);

let syncingHistory = false;

export function pathForScreen(screen) {
  return SCREEN_PATH[screen] ?? SCREEN_PATH.home;
}

export function screenFromPath(pathname) {
  const path = pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  return PATH_SCREEN[path] ?? (path === "/" ? "onboarding" : "home");
}

export function pushScreenRoute(screen, { replace = false } = {}) {
  const next = pathForScreen(screen);
  const current = location.pathname;
  if (current === next) return;
  syncingHistory = true;
  const state = { guerreScreen: screen };
  if (replace) history.replaceState(state, "", next);
  else history.pushState(state, "", next);
  syncingHistory = false;
}

/**
 * @param {{ canShow: (screen: string) => boolean, onNavigate: (screen: string, fromHistory: boolean) => void }} opts
 */
export function initAppRouter({ canShow, onNavigate }) {
  window.addEventListener("popstate", () => {
    if (syncingHistory) return;
    const screen = screenFromPath(location.pathname);
    if (canShow(screen)) onNavigate(screen, true);
    else {
      const fallback = canShow("home") ? "home" : "onboarding";
      pushScreenRoute(fallback, { replace: true });
      onNavigate(fallback, true);
    }
  });
}

export function applyInitialRoute({ canShow, onNavigate }) {
  const screen = screenFromPath(location.pathname);
  if (canShow(screen) && screen !== "onboarding") {
    pushScreenRoute(screen, { replace: true });
    onNavigate(screen, false);
    return true;
  }
  if (location.pathname !== "/" && location.pathname !== pathForScreen("home")) {
    pushScreenRoute(canShow("home") ? "home" : "onboarding", { replace: true });
  }
  return false;
}