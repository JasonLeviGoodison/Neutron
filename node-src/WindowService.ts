import { BrowserWindow, screen, app } from "electron";
import log from "electron-log";

const HIDE_MENU_BAR = true;
const HIDE_WINDOW = false;
const isWindows = process.platform === "win32";

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

let mainWin: BrowserWindow | null = null;
let permissionsWin: BrowserWindow | null = null;
let currentScreenId: number | null = null;
let isAdjustingBounds = false;
let moveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let resizeDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let screenShareHiddenPreference = false;
let screenshotHideDepth = 0;

const createAppWindow = (): BrowserWindow => {
  if (mainWin && !mainWin.isDestroyed()) {
    try {
      mainWin.show();
      mainWin.focus();
    } catch {}
    return mainWin;
  }
  const primaryDisplay = screen.getPrimaryDisplay();
  const {
    x: displayX,
    y: displayY,
    width: displayWidth,
    height: displayHeight,
  } = primaryDisplay.bounds;

  const mainWindow = new BrowserWindow({
    width: displayWidth,
    height: displayHeight,
    x: displayX,
    y: displayY,
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      devTools: !HIDE_MENU_BAR,
    },
    transparent: true,
    titleBarStyle: "hidden",
    trafficLightPosition: { x: 0, y: -2000 },
    resizable: true,
    alwaysOnTop: true,
    type: "normal",
    hasShadow: false,
    frame: false,
    autoHideMenuBar: true,
    skipTaskbar: isWindows ? true : false, // Hide from Windows taskbar/Alt-Tab/Task View
    hiddenInMissionControl: true, // Show in macOS Mission Control and Dock
  });

  mainWin = mainWindow;

  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = {
      ...details.responseHeaders,
      "Content-Security-Policy": [
        "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; media-src 'self' data: blob:; img-src 'self' data: blob:; connect-src 'self' https: wss:",
      ],
    };

    callback({ responseHeaders });
  });

  mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);

  mainWindow.setContentProtection(HIDE_WINDOW);
  try {
    // Ensure no native menu bar is shown on Windows
    mainWindow.setMenuBarVisibility(false);
  } catch {}

  // macOS-only API; guard to avoid runtime errors on Windows/Linux
  try {
    if (
      process.platform === "darwin" &&
      typeof mainWindow.setWindowButtonVisibility === "function"
    ) {
      mainWindow.setWindowButtonVisibility(false);
    }
  } catch {}

  if (!HIDE_MENU_BAR) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.setSkipTaskbar(isWindows ? true : false);

  setWindowAlwaysOnTopAllDesktops(mainWindow);

  // Optionally open DevTools in development only
  if (!HIDE_MENU_BAR) mainWindow.webContents.openDevTools();

  // Initialize screen tracking
  const initializeScreenTracking = () => {
    if (mainWindow) {
      const windowBounds = mainWindow.getBounds();
      const display = screen.getDisplayMatching(windowBounds);
      currentScreenId = display.id;
      log.info(
        `📺 App window initialized on screen ID: ${currentScreenId}, display: ${display.bounds.width}x${display.bounds.height}`
      );

      // Send initial screen info to renderer
      mainWindow.webContents.once("dom-ready", () => {
        mainWindow?.webContents.send("screen-change", currentScreenId);
      });

      try {
        setWindowToDisplayBounds(mainWindow, display);
      } catch (e) {
        log.warn("Failed to set initial window bounds:", e);
      }
    }
  };

  mainWindow.on("move", () => {
    if (!mainWindow || isAdjustingBounds) return;
    if (moveDebounceTimer) clearTimeout(moveDebounceTimer);
    moveDebounceTimer = setTimeout(() => {
      if (!mainWindow) return;
      const windowBounds = mainWindow.getBounds();
      const newDisplay = screen.getDisplayMatching(windowBounds);
      const newScreenId = newDisplay?.id ?? null;

      if (newScreenId && newScreenId !== currentScreenId) {
        const oldScreenId = currentScreenId;
        currentScreenId = newScreenId;
        log.info(`📺 App window moved to different screen: ${oldScreenId} → ${newScreenId}`);
        log.info(
          `📺 New screen: ${newDisplay.bounds.width}x${newDisplay.bounds.height} at ${newDisplay.bounds.x},${newDisplay.bounds.y}`
        );
        try {
          setWindowToDisplayBounds(mainWindow, newDisplay);
        } catch (e) {
          log.warn("Failed to resize window after moving displays:", e);
        }
        mainWindow.webContents.send("screen-change", newScreenId);
      }
    }, 200);
  });

  // Keep window snapped when resized (debounced)
  mainWindow.on("resize", () => {
    if (!mainWindow || isAdjustingBounds) return;
    if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
    resizeDebounceTimer = setTimeout(() => {
      if (!mainWindow) return;
      const windowBounds = mainWindow.getBounds();
      const display = screen.getDisplayMatching(windowBounds);
      //if (display) snapWindowToRightEdge(mainWindow, display);
    }, 150);
  });

  // React to display changes (resolution/origin changes)
  const handleDisplayMetricsChange = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const windowBounds = mainWindow.getBounds();
    const display = screen.getDisplayMatching(windowBounds);
    if (display) {
      currentScreenId = display.id;
      try {
        setWindowToDisplayBounds(mainWindow, display);
      } catch (e) {
        log.warn("Failed to resize window on display metrics change:", e);
      }
      if (!mainWindow.webContents.isDestroyed()) {
        mainWindow.webContents.send("screen-change", currentScreenId);
      }
    }
  };
  screen.on("display-added", handleDisplayMetricsChange);
  screen.on("display-removed", handleDisplayMetricsChange);
  screen.on("display-metrics-changed", handleDisplayMetricsChange);

  mainWindow.once("ready-to-show", () => {
    try {
      mainWindow?.show();
      mainWindow?.focus();
    } catch {}
    initializeScreenTracking();
  });

  mainWindow.on("blur", () => {
    setWindowAlwaysOnTopAllDesktops(mainWindow);
    mainWindow.webContents.send("hide-sidebar");
  });

  // Properly handle close to destroy the window instance
  mainWindow.on("close", (event) => {
    try {
      mainWindow.setVisibleOnAllWorkspaces(false);
      mainWindow.setAlwaysOnTop(false);
    } catch {}
  });
  mainWindow.on("closed", () => {
    screen.off("display-added", handleDisplayMetricsChange);
    screen.off("display-removed", handleDisplayMetricsChange);
    screen.off("display-metrics-changed", handleDisplayMetricsChange);
    mainWin = null;
  });
  mainWin = mainWindow;
  applyScreenShareHidden(screenShareHiddenPreference);

  return mainWindow;
};

function setWindowAlwaysOnTopAllDesktops(win: BrowserWindow | null) {
  if (!win) return;
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setAlwaysOnTop(true, "screen-saver");
}

// Move the given window to the display under the current cursor and snap to that display's bounds
function moveWindowToCursorDisplay(targetWindow: BrowserWindow | null) {
  if (!targetWindow) return;
  try {
    const cursorPoint = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursorPoint);
    if (!display) return;
    if (display.id !== currentScreenId) {
      currentScreenId = display.id;
      setWindowToDisplayBounds(targetWindow, display);
      try {
        targetWindow.webContents.send("screen-change", currentScreenId);
      } catch {}
    }
  } catch (e) {
    log.warn("Failed to move window to cursor display:", e);
  }
}

// Ensure the app window exactly matches the provided display's bounds
function setWindowToDisplayBounds(targetWindow: BrowserWindow, display: Electron.Display) {
  if (!targetWindow || !display) return;
  try {
    isAdjustingBounds = true;
    const { x, y, width, height } = display.bounds;
    targetWindow.setFullScreen(false);
    try {
      targetWindow.unmaximize();
    } catch {}
    targetWindow.setBounds({ x, y, width, height });
  } finally {
    // Allow move/resize events again after the synchronous setBounds completes
    isAdjustingBounds = false;
  }
}

async function showWindow(): Promise<BrowserWindow | null> {
  return createAppWindow();
}

function createLogoutWindow(): void {
  // No-op: open-source build has no remote session to terminate.
  try {
    BrowserWindow.getAllWindows().forEach((window) => window.close());
    app.quit();
  } catch {}
}

// Function to get the current screen ID (for use by other modules)
const getCurrentScreenId = (): number | null => {
  return currentScreenId;
};

export {
  createAppWindow,
  createLogoutWindow,
  showWindow,
  getCurrentScreenId,
  moveWindowToCursorDisplay,
};

function createPermissionsWindow(): BrowserWindow {
  if (permissionsWin && !permissionsWin.isDestroyed()) {
    try {
      permissionsWin.show();
      permissionsWin.focus();
      permissionsWin.setIgnoreMouseEvents(false, { forward: true });
    } catch {}
    return permissionsWin;
  }

  const display = screen.getPrimaryDisplay();
  const width = Math.min(700, display.bounds.width - 400);
  const height = Math.min(840, display.bounds.height - 160);
  const leftMargin = 40;
  const topMargin = Math.max(40, Math.round((display.bounds.height - height) / 4));

  permissionsWin = new BrowserWindow({
    width,
    height,
    x: display.bounds.x + leftMargin,
    y: display.bounds.y + topMargin,
    show: true,
    resizable: true,
    frame: false,
    transparent: true,
    autoHideMenuBar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      devTools: !HIDE_MENU_BAR,
    },
    trafficLightPosition: { x: 14, y: 14 },
    hiddenInMissionControl: false,
  });

  permissionsWin.setContentProtection(false);
  permissionsWin.setIgnoreMouseEvents(false, { forward: true });

  try {
    const url = `${MAIN_WINDOW_WEBPACK_ENTRY}?permissionOnly=1`;
    permissionsWin.loadURL(url);
  } catch (e) {
    log.error("Failed to load permissions window URL:", e);
  }

  permissionsWin.once("ready-to-show", () => {
    permissionsWin?.show();
    permissionsWin?.setIgnoreMouseEvents(false, { forward: true });
  });

  permissionsWin.on("focus", () => {
    permissionsWin?.setIgnoreMouseEvents(false, { forward: true });
  });

  permissionsWin.on("show", () => {
    permissionsWin?.setIgnoreMouseEvents(false, { forward: true });
  });

  permissionsWin.on("closed", () => {
    permissionsWin = null;
  });

  return permissionsWin;
}

function closePermissionsWindow(): void {
  if (!permissionsWin) return;
  try {
    permissionsWin.close();
  } catch {}
  permissionsWin = null;
}

export { createPermissionsWindow, closePermissionsWindow };

function applyScreenShareHidden(hidden: boolean) {
  const window = mainWin;
  if (!window || window.isDestroyed()) return;
  try {
    window.setContentProtection(hidden);
  } catch {}
  try {
    (window as any).setExcludedFromCapture?.(hidden);
  } catch {}
}

function setScreenShareHiddenPreference(hidden: boolean) {
  screenShareHiddenPreference = hidden;
  if (screenshotHideDepth === 0) {
    applyScreenShareHidden(hidden);
  }
}

function prepareWindowForScreenshot() {
  screenshotHideDepth += 1;
  if (screenshotHideDepth === 1) {
    applyScreenShareHidden(true);
  }
}

function restoreWindowAfterScreenshot() {
  if (screenshotHideDepth === 0) return;
  screenshotHideDepth -= 1;
  if (screenshotHideDepth === 0) {
    applyScreenShareHidden(screenShareHiddenPreference);
  }
}

export { setScreenShareHiddenPreference, prepareWindowForScreenshot, restoreWindowAfterScreenshot };
