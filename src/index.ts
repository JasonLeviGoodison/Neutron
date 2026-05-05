import { app, BrowserWindow } from "electron";
import { Computer } from "./computer";
import { MacOSComputer } from "./macos-computer";
import { WindowsComputer } from "./windows-computer";
import { ApiMessage } from "./types";
import { Agent } from "./agent";
import { setupIpcHandlers } from "../node-src/IPCHandlers";
import {
  createAppWindow,
  showWindow,
  moveWindowToCursorDisplay,
  createPermissionsWindow,
} from "../node-src/WindowService";
import { ensureInitialSettings } from "../node-src/InternalSettings";
import authService from "../node-src/AuthService";
import log from "electron-log";
import dotenv from "dotenv";
import { checkForUpdates } from "./auto-updater";
import { getRefreshToken } from "../node-src/StoreService";
dotenv.config();

if (require("electron-squirrel-startup")) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
let computer: Computer | null = null;
let agent: Agent | null = null;
let conversationItems: ApiMessage[] = [];
let conversationId: string | null = null;

// Parent-process hard kill for stray mac_subprocess helpers (macOS) - synchronous with logging
function killResidualMacSubprocessesSync(): void {
  if (process.platform !== "darwin") {
    try {
      log.info("[SubprocKill] Skipping mac subprocess cleanup on non-macOS:", process.platform);
    } catch {}
    return;
  }
  try {
    const { execSync } = require("child_process");
    const path = require("path");
    const resourcesBase: string = (process.resourcesPath || "").toString();
    const devBase: string = path.resolve(process.cwd(), "subprocess");

    let stdout = "";
    try {
      stdout = execSync("ps -axo pid=,command=", { encoding: "utf8" });
    } catch (e) {
      try {
        log.warn("[SubprocKill] ps failed:", e);
      } catch {}
      return;
    }

    try {
      log.info("[SubprocKill] Scanning for mac_subprocess entries...");
    } catch {}

    const lines = stdout.split(/\n+/).filter(Boolean);
    const targets: number[] = [];
    const matched: { pid: number; cmd: string }[] = [];

    for (const line of lines) {
      try {
        const trimmed = line.trim();
        const spaceIdx = trimmed.indexOf(" ");
        if (spaceIdx <= 0) continue;
        const pidStr = trimmed.slice(0, spaceIdx).trim();
        const cmd = trimmed.slice(spaceIdx + 1);
        if (/mac_subprocess/i.test(cmd)) {
          const belongsToApp =
            (resourcesBase && cmd.includes(resourcesBase)) || (devBase && cmd.includes(devBase));
          if (belongsToApp) {
            const pid = Number(pidStr);
            if (!Number.isNaN(pid) && pid > 1) {
              targets.push(pid);
              matched.push({ pid, cmd });
            }
          }
        }
      } catch {}
    }

    try {
      if (matched.length) {
        log.info("[SubprocKill] Matched processes:", matched.slice(0, 20));
      } else {
        log.info("[SubprocKill] No matching processes found.");
      }
    } catch {}

    for (const pid of targets) {
      try {
        process.kill(pid, "SIGTERM");
        try {
          log.info(`[SubprocKill] Sent SIGTERM to PID ${pid}`);
        } catch {}
      } catch {}
    }
    for (const pid of targets) {
      try {
        process.kill(pid, "SIGKILL");
        try {
          log.info(`[SubprocKill] Sent SIGKILL to PID ${pid}`);
        } catch {}
      } catch {}
    }
  } catch (e) {
    try {
      log.warn("[SubprocKill] sync cleanup failed:", e);
    } catch {}
  }
}

// Initialize computer instance early so it's available for screenshot functionality
const initializeComputer = () => {
  if (!computer) {
    computer = process.platform === "win32" ? new WindowsComputer() : new MacOSComputer();
    log.info("Computer initialized for platform:", process.platform);
  }
  return computer;
};

// Detect if app is packaged (production) or running in development
const isPackaged = app.isPackaged;
log.info(`App running in ${isPackaged ? "packaged" : "development"} mode`);

// Only register custom protocol if packaged
if (isPackaged) {
  app.setAsDefaultProtocolClient("maccomputeruse");
}

// Configure launch at login (startup) for packaged builds
function configureAutoLaunch() {
  if (!isPackaged) {
    log.info("Skipping auto-launch configuration in development mode");
    return;
  }
  try {
    const current = app.getLoginItemSettings();
    if (!current.openAtLogin) {
      if (process.platform === "darwin") {
        app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true });
      } else if (process.platform === "win32") {
        app.setLoginItemSettings({
          openAtLogin: true,
          path: process.execPath,
          args: [],
        });
      } else {
        // Linux autostart would require creating a .desktop file in ~/.config/autostart
        log.info("Auto-launch on Linux not configured (skipping)");
      }
      log.info("Enabled launch at login");
    } else {
      log.info("Launch at login already enabled");
    }
  } catch (error) {
    log.warn("Failed to configure launch at login:", error);
  }
}

// Handle protocol URLs (for authentication callback) - only in packaged mode
app.on("open-url", async (event, url) => {
  if (!isPackaged) return;
  event.preventDefault();

  if (url.startsWith("maccomputeruse://callback")) {
    try {
      await authService.loadTokens(url);
      const appWindow = createAppWindow();
      mainWindow = appWindow;
    } catch (error) {
      log.error("Authentication failed via protocol handler:", error);
    }
  }
});

// Handle Windows protocol activation via second-instance
app.on("second-instance", (event, commandLine, workingDirectory) => {
  const hasPermissionOnly = commandLine.some((arg) => /permissions?Only/i.test(arg));
  if (hasPermissionOnly) {
    try {
      createPermissionsWindow();
    } catch (e) {
      log.error("Failed to create permissions window on second-instance:", e);
    }
    return;
  }
  // Protocol URLs are passed as command line arguments on Windows
  const protocolUrl = commandLine.find((arg) => arg.startsWith("maccomputeruse://"));
  if (protocolUrl && protocolUrl.startsWith("maccomputeruse://callback")) {
    getRefreshToken()
      .then((refresh: string | null) => {
        if (refresh) {
          log.info("second-instance: Refresh token already present, skipping loadTokens");
          if (!mainWindow) {
            const appWindow = createAppWindow();
            mainWindow = appWindow;
          }
          return;
        }
        return authService.loadTokens(protocolUrl).then(() => {
          if (!mainWindow) {
            const appWindow = createAppWindow();
            mainWindow = appWindow;
          }
        });
      })
      .catch((error: any) => {
        log.error("Authentication failed via protocol handler:", error);
      });
  }
});

const isFirstInstance = app.requestSingleInstanceLock();

if (!isFirstInstance) {
  const hasPermissionOnlyArg = process.argv.some((arg) => /permissions?Only/i.test(arg));
  if (!hasPermissionOnlyArg) {
    app.quit();
  }
}

const acknowledgeSafetyCheckCallback = (message: string): boolean => {
  console.log(`Safety check auto-acknowledged: ${message}`);
  return true;
};

setupIpcHandlers({
  getMainWindow: () => mainWindow,
  getComputer: () => {
    if (!computer) {
      computer = process.platform === "win32" ? new WindowsComputer() : new MacOSComputer();
    }
    return computer;
  },
  setComputer: (newComputer: Computer | null) => {
    computer = newComputer;
  },
  getAgent: () => agent,
  setAgent: (newAgent: Agent | null) => {
    agent = newAgent;
  },
  getConversationItems: () => conversationItems,
  setConversationItems: (items: ApiMessage[]) => {
    conversationItems = items;
  },
  addConversationItems: (items: ApiMessage[]) => {
    conversationItems.push(...items);
  },
  getConversationId: () => conversationId,
  setConversationId: (id: string) => {
    conversationId = id;
  },
  acknowledgeSafetyCheckCallback,
});

app.on("ready", async () => {
  log.info("🚀 Electron app ready event fired");

  try {
    await ensureInitialSettings();
    killResidualMacSubprocessesSync();

    try {
      await checkForUpdates();
    } catch (e) {
      log.warn("Auto-update check failed to start:", e);
    }

    configureAutoLaunch();

    log.info("📋 Calling showWindow() to determine auth state and create window");
    const createdWindow = await showWindow();

    if (createdWindow) {
      log.info("✅ Main window created successfully");
      mainWindow = createdWindow;
      log.info(
        `📏 Window bounds: ${createdWindow.getBounds().width}x${
          createdWindow.getBounds().height
        } at (${createdWindow.getBounds().x}, ${createdWindow.getBounds().y})`
      );
      log.info(`👁️ Window visible: ${createdWindow.isVisible()}`);
    } else {
      log.warn("⚠️ showWindow() returned null - no main window created");
    }

    log.info("🖥️ Initializing computer for platform:", process.platform);
    initializeComputer();
  } catch (error) {
    log.error("💥 Error during app ready sequence:", error);
  }
});

app.on("before-quit", () => {
  log.info("🚪 before-quit event fired - setting isQuitting flag");
  try {
    // Best-effort cleanup of background processes
    computer?.stopClickMonitoring?.();
    killResidualMacSubprocessesSync();
    computer?.terminateAllSubProcesses?.();
  } catch {}
  app.isQuitting = true;
});

app.on("window-all-closed", () => {
  log.info("🏠 window-all-closed event fired");
  log.info(`📊 Current window count: ${BrowserWindow.getAllWindows().length}`);
  log.info(`🖥️ Platform: ${process.platform}`);

  // On Windows/Linux, don't quit if we're in auth flow
  // The app might have opened browser for auth but no Electron windows are visible
  if (process.platform !== "darwin") {
    log.info("⏳ Adding 1-second delay before checking if app should quit (non-macOS)");
    // Add a small delay to allow windows to be created
    setTimeout(() => {
      const windowCount = BrowserWindow.getAllWindows().length;
      log.info(`📊 Window count after delay: ${windowCount}`);
      if (windowCount === 0) {
        log.info("🚪 No windows found after delay, quitting app");
        app.quit();
      } else {
        log.info("🏠 Windows still exist, keeping app alive");
      }
    }, 1000);
  } else {
    // On macOS, only quit if explicitly requested (not just window closed)
    if (app.isQuitting) {
      log.info("🍎 macOS platform - app is quitting, allowing quit");
    } else {
      log.info("🍎 macOS platform - window closed but app not quitting, staying alive");
    }
  }
});

// Handle activate event (clicking dock icon on macOS)
app.on("activate", () => {
  log.info("🍎 App activated (dock icon clicked)");
  if (BrowserWindow.getAllWindows().length === 0) {
    log.info("📋 No windows exist, creating new window");
    showWindow();
  } else {
    // Show the existing window if it's hidden
    const mainWindow = BrowserWindow.getAllWindows()[0];
    if (mainWindow) {
      try {
        moveWindowToCursorDisplay(mainWindow);
      } catch {}
      mainWindow.webContents.send("show-sidebar"); // Show the sidebar when dock icon is clicked
      mainWindow.show();
      mainWindow.focus();
    }
  }
});
