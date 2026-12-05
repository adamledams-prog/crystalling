import { unlockLaunchAudio } from "./audio/launch-fanfare.js";
import { runBootSync } from "./boot-sync.js";
import { initAppUpdateUi } from "./app-update.js";
import { isMegaAnimPlaying } from "./features/lorus/mega-anim.js";
import { initLorusDetailUi, openLorusDetail } from "./features/hub/lorus-detail.js";
import { getSavedPseudo, setSavedPseudo } from "./features/profile/profile-store.js";
import { initProfileUi, updateHubProfileDisplay } from "./features/profile/profile.js";
import { initHubCurrency } from "./features/hub/currency.js";
import { initHubKeys } from "./features/hub/shop-keys.js";
import { initShopUi, refreshShopUi } from "./features/hub/shop.js";
import {
  disableCreatorMode,
  enableCreatorMode,
  initCreatorCodeUi,
  initCreatorModeFromStorage,
  isCreatorMode,
} from "./features/hub/creator-mode.js";
import { initHubAccountInfoUi } from "./features/hub/hub-account-info.js";
import { initHubMenuUi } from "./features/hub/hub-menu.js";
import { initCreatorChestUi, syncCreatorChestUi } from "./features/hub/creator-chest.js";
import { initSkinBoxUi } from "./features/hub/skin-box.js";
import { initCreatorGiftUi } from "./features/hub/creator-gift.js";
import { initCreatorDromaxDebugUi, initDromaxStorage, refreshDromaxUi } from "./features/hub/dromax.js";
import { closeDromaxPanel, initDromaxPanelUi } from "./features/hub/dromax-panel.js";
import { closeSkinsPanel, initCreatorSkinsUi, syncCreatorSkinsUi } from "./features/hub/creator-skins.js";
import {
  applySkinPresentation,
  ensureSkinsCatalog,
  migrateSkinStorage,
  sanitizeEquippedSkins,
  resolveLorusDisplaySrc,
} from "./features/hub/lorus-skins.js";
import { isLorusUnlocked, resetToStarterProgress } from "./features/hub/unlocks.js";
import { clearHubCharacter, initHubRosterUi, reloadHubRosterFromStorage } from "./features/hub/roster.js";
import { openRosterSlotEquip } from "./features/play/party-roster-ui.js";
import {
  getCatalogPersos,
  loadPersosCatalog,
  mergeLorusCharacters,
} from "./features/lorus/lorus-catalog.js";
import { setEquippedCardId } from "./features/profile/profile-store.js";
import { updateHubCurrencyDisplay } from "./features/hub/currency.js";
import { markStarterRevealDoneIfNeeded } from "./features/hub/starter-reveal.js";
import { migrateHubTutoFromLegacyReveal } from "./features/tuto/tuto-store.js";
import { replayHubTuto, runHubTutoIfNeeded } from "./features/tuto/tuto-hub.js";
import {
  isLorusUnlockRevealPlaying,
  playLorusUnlockRevealIfNeeded,
  shouldForceLorusGridLocked,
} from "./features/tuto/lorus-unlock-reveal.js";
import { closeProfilePanel, refreshProfileUnlocks } from "./features/profile/profile.js";
import {
  initPlatineUi,
  renderPlatine,
  syncHubPlatineChip,
  syncPlatineCreatorUi,
} from "./features/hub/platine.js";
import {
  initFriendsUi,
  onFriendsScreenClose,
  onFriendsScreenOpen,
  refreshProfileFriendCode,
} from "./features/friends/friends.js";
import {
  ensureSocialPresenceLoop,
  pulseSocialPresence,
} from "./features/friends/friends-presence.js";
import { initProfileDirectorySync } from "./features/friends/friends-profile-directory.js";
import {
  ensureAccountsMigrated,
  saveAccountSnapshot,
  getActiveAccountId,
  syncActiveAccountPseudo,
} from "./features/accounts/account-store.js";
import { initAccountsUi } from "./features/accounts/accounts-ui.js";
import {
  enterPlayLobbyWithTransition,
  initPlayLobbyUi,
  leavePlayScreen,
  onPlayLobbyOpen,
} from "./features/play/play-lobby.js";
import { initGameInviteBanner, startPartyInviteLoop } from "./features/play/party-invite.js";
import {
  dismissPartyRoomUi,
  getSavedActiveParty,
  initPartyRoomUi,
  renderPartyRoomGrid,
  syncHubPartyRoomButton,
  tryRejoinPartyRoom,
} from "./features/play/party-room.js";
import {
  applyInitialRoute,
  initAppRouter,
  pushScreenRoute,
} from "./app-router.js";
import { clearLorusPanelTheme, getLorusRarity, lorusRarityLabel } from "./features/hub/lorus-rarity.js";

const STORAGE_TUTO_STEP = "guerre_tuto_step";
const STORAGE_INSTALLED = "guerre_installed";
const STORAGE_PENDING_NEW_ACCOUNT = "guerre_pending_new_account";
const STORAGE_BROWSER_CONTINUE = "guerre_browser_continue";

let deferredPrompt = null;

const btnInstall = document.getElementById("btn-install");
const btnContinueBrowser = document.getElementById("btn-continue-browser");
const installHint = document.getElementById("install-hint");
const installBlock = document.getElementById("install-block");
const robotMessage = document.getElementById("robot-message");
const tutoPseudoForm = document.getElementById("tuto-pseudo");
const pseudoInput = document.getElementById("pseudo-input");
const screenOnboarding = document.getElementById("screen-onboarding");
const screenHome = document.getElementById("screen-home");
const screenShop = document.getElementById("screen-shop");
const screenPlatine = document.getElementById("screen-platine");
const screenFriends = document.getElementById("screen-friends");
const screenPlay = document.getElementById("screen-play");
const screenPartyRoom = document.getElementById("screen-party-room");
const lorusPanel = document.getElementById("lorus-panel");
const lorusGrid = document.getElementById("lorus-grid");
const lorusEmpty = document.getElementById("lorus-empty");

const MSG = {
  default:
    "Tu peux <strong>installer</strong> Guerre pour une meilleure expérience, ou appuyer sur <strong>Continuer sans installer</strong> pour jouer tout de suite.",
  canInstall:
    "Installe l’app avec le bouton ci-dessous, ou continue dans le navigateur si tu préfères.",
  refused: "Pas de souci. Tu pourras installer plus tard avec le bouton ou le menu du navigateur.",
  ios: "Sur iPhone ou iPad : dans Safari, touche <strong>Partager</strong> puis « Sur l'écran d'accueil ».",
  noHttps:
    "Pour installer, ouvre le site en HTTPS (par ex. une fois qu'il est en ligne sur GitHub).",
  noSw: "Utilise Chrome ou Edge pour pouvoir installer l'application.",
  hintMenu: "Menu du navigateur → Installer Guerre.",
  tutoWelcome: "Parfait, tu es sur l'application ! On commence le tutoriel.",
  tutoPseudo:
    "Parfait, écris ton <strong>pseudo</strong> — c'est comme ça que les autres te verront.",
  tutoPseudoOk: (name) =>
    `Nickel, <strong>${escapeHtml(name)}</strong> ! On t’explique le hub juste après.`,
  tutoWelcomeBack: (name) =>
    `Re-bienvenue <strong>${escapeHtml(name)}</strong> !`,
  newAccountPseudo:
    "Nouveau compte sur cet appareil — choisis un <strong>pseudo</strong>. Pas besoin de réinstaller l’app.",
};

const TUTO_STEP_PSEUDO_DONE = 1;
const APP_WATCH_MS = 10_000;

/** Écran principal actif : onboarding | home | shop | platine | friends | play */
let activeScreen = "onboarding";
let pendingNewAccountPseudo = false;

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isStandaloneDisplay() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.navigator.standalone === true
  );
}

function isDevAppBypass() {
  const params = new URLSearchParams(location.search);
  if (params.get("app") !== "1") return false;
  const host = location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

/** Vrai uniquement si l’app est ouverte depuis l’icône (PWA), pas l’onglet navigateur. */
function isOnGuerreApp() {
  return isStandaloneDisplay() || isDevAppBypass();
}

function isInstallRemembered() {
  return localStorage.getItem(STORAGE_INSTALLED) === "1";
}

function rememberInstalled() {
  localStorage.setItem(STORAGE_INSTALLED, "1");
}

function isBrowserContinue() {
  return localStorage.getItem(STORAGE_BROWSER_CONTINUE) === "1";
}

function rememberBrowserContinue() {
  localStorage.setItem(STORAGE_BROWSER_CONTINUE, "1");
}

/** Tutoriel / menu : app installée, PWA, mode créateur, ou « continuer » navigateur. */
function isTutoUnlocked() {
  return (
    isOnGuerreApp() || isCreatorMode() || isInstallRemembered() || isBrowserContinue()
  );
}

function isNewAccountFlow() {
  return (
    pendingNewAccountPseudo || sessionStorage.getItem(STORAGE_PENDING_NEW_ACCOUNT) === "1"
  );
}

function markNewAccountFlow(active) {
  if (active) sessionStorage.setItem(STORAGE_PENDING_NEW_ACCOUNT, "1");
  else sessionStorage.removeItem(STORAGE_PENDING_NEW_ACCOUNT);
}

function enterCreatorLobby() {
  enableCreatorMode();
  syncPlatineCreatorUi();
  syncCreatorChestUi();
  syncCreatorSkinsUi();
  if (!getSavedPseudo()) {
    setSavedPseudo("Créateur");
    localStorage.setItem(STORAGE_TUTO_STEP, String(TUTO_STEP_PSEUDO_DONE));
  } else if (Number(localStorage.getItem(STORAGE_TUTO_STEP) || "0") < TUTO_STEP_PSEUDO_DONE) {
    localStorage.setItem(STORAGE_TUTO_STEP, String(TUTO_STEP_PSEUDO_DONE));
  }
  updateHubProfileDisplay();
  refreshProfileUnlocks();
  renderLorusGrid();
  showHomeScreen();
}

function exitCreatorLobby() {
  disableCreatorMode();
  syncPlatineCreatorUi();
  syncCreatorChestUi();
  syncCreatorSkinsUi();
  refreshProfileUnlocks();
  renderLorusGrid();
  refreshInstallUI();
}

async function handleCreatorReset() {
  resetToStarterProgress();
  setEquippedCardId("cubes-violet");
  refreshProfileUnlocks();
  updateHubProfileDisplay();
  renderLorusGrid();
  refreshShopUi();
  clearHubCharacter();
  updateHubCurrencyDisplay();
  refreshDromaxUi();
  await markStarterRevealDoneIfNeeded();
  await runHubTutoIfNeeded();
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

function say(html) {
  robotMessage.innerHTML = html;
}

function showInstallButton(show) {
  btnInstall.classList.toggle("hidden", !show);
  btnInstall.disabled = !show;
}

function showContinueBrowserButton(show) {
  if (!btnContinueBrowser) return;
  const visible = show && !isOnGuerreApp();
  btnContinueBrowser.classList.toggle("hidden", !visible);
  btnContinueBrowser.disabled = !visible;
}

function setHint(text) {
  if (text) {
    installHint.textContent = text;
    installHint.classList.remove("hidden");
  } else {
    installHint.classList.add("hidden");
  }
}

function getTutoStep() {
  return Number(localStorage.getItem(STORAGE_TUTO_STEP) || "0");
}

function isTutoComplete() {
  return Boolean(getSavedPseudo()) && getTutoStep() >= TUTO_STEP_PSEUDO_DONE;
}

function activateScreen(which) {
  activeScreen = which;
  const onboarding = which === "onboarding";
  const home = which === "home";
  const shop = which === "shop";
  const platine = which === "platine";
  const friends = which === "friends";
  const play = which === "play";
  const partyRoom = which === "partyRoom";

  document.body.classList.toggle("mode-onboarding", onboarding);
  document.body.classList.toggle("mode-home", home);
  document.body.classList.toggle("mode-shop", shop);
  document.body.classList.toggle("mode-platine", platine);
  document.body.classList.toggle("mode-friends", friends);
  document.body.classList.toggle("mode-play", play);
  document.body.classList.toggle("mode-party-room", partyRoom);

  screenOnboarding.classList.toggle("hidden", !onboarding);
  screenOnboarding.hidden = !onboarding;
  screenHome.classList.toggle("hidden", !home);
  screenHome.hidden = !home;
  screenShop?.classList.toggle("hidden", !shop);
  if (screenShop) screenShop.hidden = !shop;
  screenPlatine?.classList.toggle("hidden", !platine);
  if (screenPlatine) screenPlatine.hidden = !platine;
  screenFriends?.classList.toggle("hidden", !friends);
  if (screenFriends) screenFriends.hidden = !friends;
  screenPlay?.classList.toggle("hidden", !play);
  if (screenPlay) screenPlay.hidden = !play;
  screenPartyRoom?.classList.toggle("hidden", !partyRoom);
  if (screenPartyRoom) screenPartyRoom.hidden = !partyRoom;
}

function runScreenEnterHook(which) {
  tryLockLandscape();
  if (which === "shop") refreshShopUi();
  if (which === "platine") {
    syncPlatineCreatorUi();
    renderPlatine();
  }
  if (which === "friends") onFriendsScreenOpen();
  if (which === "play") onPlayLobbyOpen();
  if (which === "partyRoom") {
    const party = getSavedActiveParty();
    if (party) renderPartyRoomGrid(party);
  }
}

function canOpenRoutedScreen(which) {
  if (which === "onboarding") return true;
  if (!isTutoUnlocked()) return false;
  if (!isTutoComplete()) return which === "home" || which === "onboarding";
  return ["home", "shop", "platine", "friends", "play", "partyRoom"].includes(which);
}

function openScreenFromHistory(which) {
  if (!canOpenRoutedScreen(which)) return;
  const lorusPanel = document.getElementById("lorus-panel");
  if (lorusPanel && !lorusPanel.hidden) {
    lorusPanel.classList.add("hidden");
    lorusPanel.hidden = true;
  }
  closeProfilePanel();
  activateScreen(which);
  if (which === "home") {
    updateHomeProfile();
    ensureSocialPresenceLoop();
    startPartyInviteLoop();
  }
  if (which === "friends") {
    const panel = document.getElementById("friends-add-panel");
    if (panel && !panel.hidden) {
      panel.classList.add("hidden");
      panel.hidden = true;
    }
  }
  if (which === "partyRoom") {
    void tryRejoinPartyRoom();
    return;
  }
  runScreenEnterHook(which);
}

function showScreen(which, { updateRoute = true } = {}) {
  activateScreen(which);
  if (updateRoute && canOpenRoutedScreen(which)) {
    pushScreenRoute(which, { replace: which === "onboarding" });
  }
}

function showShopScreen() {
  const lorusPanel = document.getElementById("lorus-panel");
  if (lorusPanel && !lorusPanel.hidden) {
    lorusPanel.classList.add("hidden");
    lorusPanel.hidden = true;
  }
  closeProfilePanel();
  showScreen("shop");
  tryLockLandscape();
  refreshShopUi();
}

function showHomeFromShop() {
  showScreen("home");
  tryLockLandscape();
}

function showPlatineScreen() {
  const lorusPanel = document.getElementById("lorus-panel");
  if (lorusPanel && !lorusPanel.hidden) {
    lorusPanel.classList.add("hidden");
    lorusPanel.hidden = true;
  }
  closeProfilePanel();
  showScreen("platine");
  tryLockLandscape();
  syncPlatineCreatorUi();
  renderPlatine();
}

function showHomeFromPlatine() {
  showScreen("home");
  tryLockLandscape();
}

function showFriendsScreen() {
  const lorusPanel = document.getElementById("lorus-panel");
  if (lorusPanel && !lorusPanel.hidden) {
    lorusPanel.classList.add("hidden");
    lorusPanel.hidden = true;
  }
  closeProfilePanel();
  showScreen("friends");
  tryLockLandscape();
  onFriendsScreenOpen();
}

function showHomeFromFriends() {
  const panel = document.getElementById("friends-add-panel");
  if (panel && !panel.hidden) {
    panel.classList.add("hidden");
    panel.hidden = true;
  }
  onFriendsScreenClose();
  showScreen("home");
  tryLockLandscape();
}

function showPlayScreen() {
  const lorusPanel = document.getElementById("lorus-panel");
  if (lorusPanel && !lorusPanel.hidden) {
    lorusPanel.classList.add("hidden");
    lorusPanel.hidden = true;
  }
  closeProfilePanel();
  showScreen("play");
  tryLockLandscape();
  onPlayLobbyOpen();
}

function showHomeFromPlay() {
  showScreen("home");
  tryLockLandscape();
}

function showPartyRoomScreen() {
  closeProfilePanel();
  showScreen("partyRoom");
  tryLockLandscape();
}

function showHomeFromPartyRoom() {
  dismissPartyRoomUi();
  showScreen("home");
  tryLockLandscape();
  startPartyInviteLoop();
  syncHubPartyRoomButton();
}

function openPlayFromHub() {
  enterPlayLobbyWithTransition(showPlayScreen);
}

function updateHomeProfile() {
  updateHubProfileDisplay();
  syncHubPlatineChip();
}

async function showHomeScreen() {
  updateHomeProfile();
  showScreen("home");
  tryLockLandscape();
  ensureSocialPresenceLoop();
  startPartyInviteLoop();
  syncHubPartyRoomButton();
  await markStarterRevealDoneIfNeeded();
  await runHubTutoIfNeeded();
}

function showOnboardingScreen() {
  showScreen("onboarding");
}

async function tryLockLandscape() {
  const orientation = screen.orientation;
  if (!orientation?.lock) return;
  try {
    await orientation.lock("landscape");
  } catch {
    /* navigateurs / iOS souvent bloquent avant geste utilisateur */
  }
}

let lorusClasseFilter = "all";

function catalogPersos() {
  return getCatalogPersos();
}

function matchesLorusFilter(ch) {
  if (lorusClasseFilter === "all") return true;
  return ch.classe === lorusClasseFilter;
}

function setLorusClasseFilter(next) {
  lorusClasseFilter = next;
  document.querySelectorAll("[data-lorus-filter]").forEach((btn) => {
    const active = btn.dataset.lorusFilter === next;
    btn.classList.toggle("lorus-filter--active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  renderLorusGrid();
}

function renderLorusGrid() {
  const chars = mergeLorusCharacters().filter(matchesLorusFilter);
  lorusGrid.querySelectorAll(".lorus-card").forEach((el) => el.remove());

  if (chars.length === 0) {
    lorusEmpty.classList.remove("hidden");
    lorusEmpty.textContent =
      lorusClasseFilter === "all"
        ? "Aucun perso pour l’instant — ajoute-les ici bientôt."
        : "Aucun personnage dans cette classe pour l’instant.";
    return;
  }

  lorusEmpty.classList.add("hidden");

  for (const ch of chars) {
    const lorusId = ch.id || ch.src;
    const catalogIndex = catalogPersos().findIndex((p) => (p.id || p.src) === lorusId);
    const unlocked = isLorusUnlocked(lorusId, catalogIndex);
    const showLocked = shouldForceLorusGridLocked() ? true : !unlocked;
    const showUnlockedUi = !showLocked;

    const li = document.createElement("li");
    li.className = "lorus-card";
    li.dataset.lorusId = lorusId;
    if (showLocked) li.classList.add("lorus-card--locked");
    li.setAttribute("role", "button");
    const name = ch.name || "Personnage";

    const thumbSrc = resolveLorusDisplaySrc(ch);
    const img = document.createElement("img");
    img.src = thumbSrc;
    img.alt = "";
    img.width = 96;
    img.height = 96;
    img.draggable = false;
    if (ch.pixelSrc && thumbSrc === ch.pixelSrc) img.classList.add("lorus-card-img--pixel");
    applySkinPresentation(img, lorusId);

    const label = document.createElement("span");
    label.className = "lorus-card-name";
    label.textContent = showUnlockedUi ? name : "???";

    if (ch.classe) li.dataset.classe = ch.classe;
    const rarity = ch.rarity || (catalogIndex >= 0 ? catalogPersos()[catalogIndex]?.rarity : null);
    const resolvedRarity = getLorusRarity({ rarity });
    if (rarity) li.dataset.lorusRarity = rarity;

    const openDetail = () => {
      if (isMegaAnimPlaying() || isLorusUnlockRevealPlaying()) return;
      openLorusDetail(ch, { unlocked });
    };

    li.tabIndex = 0;
    li.removeAttribute("aria-disabled");
    li.setAttribute(
      "aria-label",
      showUnlockedUi ? `Voir ${name}` : `Voir la fiche de ${name} — non débloqué`,
    );

    const parts = [img, label];
    if (resolvedRarity) {
      const badge = document.createElement("span");
      badge.className = "lorus-card-rarity";
      badge.dataset.lorusRarity = resolvedRarity;
      badge.textContent = lorusRarityLabel({ rarity: resolvedRarity });
      parts.splice(1, 0, badge);
    }
    if (showLocked) {
      const lock = document.createElement("span");
      lock.className = "lorus-card-lock";
      lock.setAttribute("aria-hidden", "true");
      lock.textContent = "🔒";
      parts.splice(1, 0, lock);
    }

    li.addEventListener("click", openDetail);
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openDetail();
      }
    });

    li.append(...parts);

    lorusGrid.append(li);
  }
}

async function openLorusPanel() {
  await loadPersosCatalog();
  const pendingReveal = shouldForceLorusGridLocked();
  renderLorusGrid();
  lorusPanel.classList.remove("hidden");
  lorusPanel.hidden = false;
  document.getElementById("lorus-close")?.focus();
  if (pendingReveal) {
    await playLorusUnlockRevealIfNeeded({
      getCardName: (id) => catalogPersos().find((p) => p.id === id)?.name ?? "???",
      onDone: () => renderLorusGrid(),
    });
  }
}

function closeLorusPanel() {
  const sheet = lorusPanel.querySelector(".lorus-sheet");
  clearLorusPanelTheme(lorusPanel, sheet);
  lorusPanel.classList.add("hidden");
  lorusPanel.hidden = true;
  document.getElementById("btn-lorus")?.focus();
}

function showPseudoForm(show) {
  tutoPseudoForm.classList.toggle("hidden", !show);
  if (show) {
    const saved = getSavedPseudo();
    if (saved) pseudoInput.value = saved;
    setTimeout(() => pseudoInput.focus(), 100);
  }
}

function startTuto({ justInstalled = false, newAccount = false } = {}) {
  const addingAccount = newAccount || isNewAccountFlow();
  installBlock.classList.add("hidden");
  setHint(null);
  showInstallButton(false);
  showContinueBrowserButton(false);

  const pseudo = getSavedPseudo();
  const step = Number(localStorage.getItem(STORAGE_TUTO_STEP) || "0");

  if (pseudo && step >= TUTO_STEP_PSEUDO_DONE) {
    markNewAccountFlow(false);
    pendingNewAccountPseudo = false;
    showHomeScreen();
    return;
  }

  if (addingAccount) {
    say(MSG.newAccountPseudo);
    showPseudoForm(true);
    return;
  }

  if (pseudo && step === 0) {
    say(MSG.tutoPseudo);
    showPseudoForm(true);
    return;
  }

  if (justInstalled || step === 0) {
    if (isStandaloneDisplay() && !justInstalled) {
      say(`${MSG.tutoWelcome}<br><br>${MSG.tutoPseudo}`);
    } else {
      say(MSG.tutoPseudo);
    }
    showPseudoForm(true);
  }
}

function showInstallRequiredUI() {
  showOnboardingScreen();
  installBlock.classList.remove("hidden");
  showPseudoForm(false);
  showContinueBrowserButton(true);

  if (deferredPrompt) {
    say(MSG.canInstall);
    showInstallButton(true);
    setHint(null);
    return true;
  }

  say(MSG.default);
  showInstallButton(false);

  if (isIos()) {
    say(
      `${MSG.ios}<br><br>Ou touche <strong>Continuer sans installer</strong> pour rester dans Safari.`
    );
    setHint(null);
    return;
  }

  const isSecure =
    location.protocol === "https:" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  if (!isSecure) {
    say(MSG.noHttps);
    setHint(null);
    showContinueBrowserButton(true);
    return;
  }

  if (!("serviceWorker" in navigator)) {
    say(MSG.noSw);
    setHint(null);
    showContinueBrowserButton(true);
    return;
  }

  setHint(MSG.hintMenu);
  showContinueBrowserButton(true);
  return true;
}

function refreshInstallUI(opts) {
  if (!isTutoUnlocked() && !isNewAccountFlow()) {
    if (!lorusPanel.hidden) closeLorusPanel();
    showInstallRequiredUI();
    return;
  }

  if (isTutoComplete()) {
    if (
      activeScreen === "shop" ||
      activeScreen === "platine" ||
      activeScreen === "friends" ||
      activeScreen === "play" ||
      activeScreen === "partyRoom"
    ) {
      return;
    }
    if (activeScreen === "home") {
      updateHomeProfile();
      return;
    }
    showHomeScreen();
    return;
  }

  showOnboardingScreen();
  const newAccount = isNewAccountFlow();
  pendingNewAccountPseudo = false;
  startTuto({ ...opts, newAccount });
}

async function reloadGameStateAfterAccountChange() {
  closeLorusPanel();
  closeDromaxPanel();
  closeSkinsPanel();
  closeProfilePanel();
  await ensureSkinsCatalog();
  migrateSkinStorage();
  sanitizeEquippedSkins();
  initCreatorModeFromStorage();
  syncPlatineCreatorUi();
  syncCreatorChestUi();
  syncCreatorSkinsUi();
  reloadHubRosterFromStorage();
  updateHomeProfile();
  refreshProfileUnlocks();
  renderLorusGrid();
  updateHubCurrencyDisplay();
  refreshDromaxUi();
  refreshShopUi();
  renderPlatine();
  refreshProfileFriendCode();
  if (activeScreen === "friends") onFriendsScreenOpen();

  if (!isTutoComplete()) {
    refreshInstallUI();
    return;
  }
  if (activeScreen === "shop" || activeScreen === "platine" || activeScreen === "friends" || activeScreen === "partyRoom") {
    return;
  }
  showScreen("home");
  tryLockLandscape();
  await markStarterRevealDoneIfNeeded();
  await runHubTutoIfNeeded();
}

async function handleAccountChanged(opts = {}) {
  if (opts.newAccount) {
    pendingNewAccountPseudo = true;
    markNewAccountFlow(true);
  } else {
    markNewAccountFlow(false);
    pendingNewAccountPseudo = false;
  }
  const id = getActiveAccountId();
  if (id) saveAccountSnapshot(id);
  await reloadGameStateAfterAccountChange();
}

function enforceAppPresence() {
  refreshInstallUI();
}

tutoPseudoForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const raw = pseudoInput.value.trim();
  if (raw.length < 2) {
    say(`${MSG.tutoPseudo}<br><br><em>Il faut au moins 2 lettres.</em>`);
    pseudoInput.focus();
    return;
  }
  if (raw.length > 20) {
    say(`${MSG.tutoPseudo}<br><br><em>20 caractères maximum.</em>`);
    return;
  }

  setSavedPseudo(raw);
  localStorage.setItem(STORAGE_TUTO_STEP, String(TUTO_STEP_PSEUDO_DONE));
  syncActiveAccountPseudo();
  markNewAccountFlow(false);
  pendingNewAccountPseudo = false;
  showPseudoForm(false);
  pulseSocialPresence();
  say(MSG.tutoPseudoOk(raw));
  setTimeout(() => showHomeScreen(), 1400);
});

document.getElementById("btn-salle")?.addEventListener("click", () => {
  void tryRejoinPartyRoom();
});

document.getElementById("btn-lorus")?.addEventListener("click", () => {
  openLorusPanel();
});

document.getElementById("lorus-close")?.addEventListener("click", () => {
  closeLorusPanel();
});

document.getElementById("lorus-backdrop")?.addEventListener("click", () => {
  closeLorusPanel();
});

document.querySelectorAll("[data-lorus-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const next = btn.dataset.lorusFilter;
    if (next) setLorusClasseFilter(next);
  });
});

document.getElementById("btn-amis")?.addEventListener("click", () => {
  showFriendsScreen();
});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  refreshInstallUI();
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  rememberInstalled();
  refreshInstallUI({ justInstalled: true });
});

btnInstall?.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  if (outcome === "dismissed") say(MSG.refused);
  refreshInstallUI();
});

btnContinueBrowser?.addEventListener("click", () => {
  void unlockLaunchAudio();
  rememberBrowserContinue();
  refreshInstallUI();
});

btnInstall?.addEventListener("pointerdown", () => {
  void unlockLaunchAudio();
}, { capture: true });

async function syncInstalledState() {
  if (isOnGuerreApp()) rememberInstalled();
  if (isInstallRemembered()) return;
  if (!("getInstalledRelatedApps" in navigator)) return;
  try {
    const related = await navigator.getInstalledRelatedApps();
    if (related.length > 0) {
      rememberInstalled();
    }
  } catch {
    /* ignore */
  }
}

function watchStandaloneMode() {
  const mq = window.matchMedia("(display-mode: standalone)");
  const onChange = () => {
    if (mq.matches) refreshInstallUI();
  };
  if (mq.addEventListener) mq.addEventListener("change", onChange);
  else mq.addListener(onChange);
}

watchStandaloneMode();

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") enforceAppPresence();
});

window.addEventListener("load", async () => {
  await runBootSync();
  ensureAccountsMigrated();
  migrateHubTutoFromLegacyReveal();
  await loadPersosCatalog();
  await ensureSkinsCatalog();
  migrateSkinStorage();
  sanitizeEquippedSkins();
  await syncInstalledState();
  initCreatorModeFromStorage();
  if (isCreatorMode()) enterCreatorLobby();
  else syncCreatorChestUi();
  syncCreatorSkinsUi();
  refreshInstallUI();
  initAppUpdateUi();
  initHubMenuUi();
  initHubAccountInfoUi();
  initProfileUi();
  document.getElementById("btn-replay-hub-tuto")?.addEventListener("click", () => {
    void replayHubTuto();
  });
  initHubRosterUi(openRosterSlotEquip);
  initLorusDetailUi({ onAfterEquip: () => closeLorusPanel() });
  initHubCurrency();
  initDromaxStorage();
  initCreatorDromaxDebugUi();
  initHubKeys();
  initDromaxPanelUi({ onLorusRefresh: () => renderLorusGrid() });
  initShopUi({
    openShop: showShopScreen,
    closeShop: showHomeFromShop,
    onLorusRefresh: () => renderLorusGrid(),
    onProfileUnlockRefresh: () => refreshProfileUnlocks(),
  });
  initPlatineUi({
    onLorusRefresh: () => renderLorusGrid(),
  });
  initFriendsUi();
  initGameInviteBanner();
  initAppRouter({
    canShow: canOpenRoutedScreen,
    onNavigate: (screen) => {
      if (screen === activeScreen) return;
      openScreenFromHistory(screen);
    },
  });
  initPlayLobbyUi({
    onLeave: () => {
      leavePlayScreen();
      showHomeFromPlay();
    },
  });
  initPartyRoomUi({
    showPartyRoom: showPartyRoomScreen,
    onBack: showHomeFromPartyRoom,
    onNotify: (text) => say(`<em>${text}</em>`),
  });
  initAccountsUi({ onAccountChange: handleAccountChanged });
  document.getElementById("btn-platine")?.addEventListener("click", showPlatineScreen);
  document.getElementById("friends-back")?.addEventListener("click", showHomeFromFriends);
  document.getElementById("platine-back")?.addEventListener("click", showHomeFromPlatine);
  syncPlatineCreatorUi();
  syncHubPlatineChip();
  initCreatorCodeUi({
    onEnter: enterCreatorLobby,
    onExit: exitCreatorLobby,
    onReset: handleCreatorReset,
  });
  initCreatorChestUi();
  initSkinBoxUi();
  initCreatorGiftUi();
  void initCreatorSkinsUi();
  window.addEventListener("guerre-lorus-skin-change", () => {
    renderLorusGrid();
    renderHubRoster();
  });
  window.addEventListener("guerre-hub-tuto-replay-request", () => {
    showScreen("home");
    tryLockLandscape();
  });
  setInterval(enforceAppPresence, APP_WATCH_MS);
  if (isTutoComplete()) {
    startPartyInviteLoop();
    const rejoined = await tryRejoinPartyRoom();
    if (!rejoined) {
      applyInitialRoute({
        canShow: canOpenRoutedScreen,
        onNavigate: openScreenFromHistory,
      });
    }
  }
});