import { globalShortcut } from "electron";
import { MacOSComputer } from "../src/macos-computer";
import { WindowsComputer } from "../src/windows-computer";
import { Computer } from "../src/computer";
import { broadcastToWindows } from "./utils";

interface DoubleTapDependencies {
  getMainWindow: () => Electron.BrowserWindow | null;
  getComputer: () => Computer | null;
  setComputer: (computer: Computer | null) => void;
}

interface DoubleTapState {
  lastTabPress: number;
  timeout: NodeJS.Timeout | null;
  readonly DOUBLE_TAP_TIMEOUT: number;
}

const state: DoubleTapState = {
  lastTabPress: 0,
  timeout: null,
  DOUBLE_TAP_TIMEOUT: 170,
};

async function sendTabToFrontmostApp(deps: DoubleTapDependencies): Promise<void> {
  let computer = deps.getComputer();
  if (!computer) {
    computer = process.platform === "win32" ? new WindowsComputer() : new MacOSComputer();
    deps.setComputer(computer);
  }

  const wasRegistered = globalShortcut.isRegistered("Tab");

  try {
    if (wasRegistered) {
      globalShortcut.unregister("Tab");
    }

    await computer.keypress(["tab"]);
    await new Promise((resolve) => setTimeout(resolve, 50));

    if (wasRegistered) {
      reregisterTabShortcut(deps);
    }
  } catch (error) {
    console.error("🎹 Error sending tab to frontmost app:", error);
    if (wasRegistered && !globalShortcut.isRegistered("Tab")) {
      reregisterTabShortcut(deps);
    }
  }
}

function reregisterTabShortcut(deps: DoubleTapDependencies): void {
  try {
    const registered = globalShortcut.register("Tab", () => {
      handleDoubleTapTab(deps, "tab-pressed");
    });

    if (!registered) {
      console.warn("🎹 Failed to re-register Tab shortcut");
    }
  } catch (e) {
    console.error("🎹 Error re-registering Tab shortcut:", e);
  }
}

function handleDoubleTabDetected(deps: DoubleTapDependencies): void {
  if (state.timeout) {
    clearTimeout(state.timeout);
    state.timeout = null;
  }

  state.lastTabPress = 0;

  const mainWindow = deps.getMainWindow?.();
  const delivered = broadcastToWindows(
    "keyboard-shortcut",
    "double-tab-pressed",
    mainWindow || undefined
  );

  if (!delivered) {
    console.warn("🎹 No windows to receive double-tab shortcut");
  }
}

function handleSingleTabTimeout(deps: DoubleTapDependencies): void {
  state.timeout = setTimeout(async () => {
    try {
      await sendTabToFrontmostApp(deps);
    } catch (err) {
      console.error("🎹 Error in single tab timeout:", err);
    }

    state.lastTabPress = 0;
    state.timeout = null;
  }, state.DOUBLE_TAP_TIMEOUT);
}

export function handleDoubleTapTab(deps: DoubleTapDependencies, action: string): boolean {
  const currentTime = Date.now();
  const timeSinceLastTab = currentTime - state.lastTabPress;

  if (timeSinceLastTab <= state.DOUBLE_TAP_TIMEOUT && state.lastTabPress > 0) {
    handleDoubleTabDetected(deps);
    return true;
  }

  state.lastTabPress = currentTime;

  if (state.timeout) {
    clearTimeout(state.timeout);
  }

  handleSingleTabTimeout(deps);
  return true;
}

export function cleanupDoubleTapState(): void {
  if (state.timeout) {
    clearTimeout(state.timeout);
    state.timeout = null;
  }
  state.lastTabPress = 0;
}
