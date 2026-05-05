import {
  ipcMain,
  BrowserWindow,
  globalShortcut,
  shell,
  desktopCapturer,
  app,
  clipboard,
} from "electron";
import {
  isOnboardingComplete,
  getOnboardingProfile,
  saveOnboardingProfile,
  markOnboardingComplete,
  getAutoIndexingEnabled,
  setAutoIndexingEnabledSetting,
} from "./StoreService";
import { MacOSComputer } from "../src/macos-computer";
import { Computer } from "../src/computer";
import { ApiMessage, ConversationRole } from "../src/types";
import { Agent } from "../src/agent";
import { AIProvider, AdditionalAppContext } from "../src/requests/types";
import { ToolRegistry } from "./ToolRegistry";
import authService from "./AuthService";
import {
  closePermissionsWindow,
  createLogoutWindow,
  createPermissionsWindow,
  getCurrentScreenId,
  moveWindowToCursorDisplay,
  setScreenShareHiddenPreference,
  prepareWindowForScreenshot,
  restoreWindowAfterScreenshot,
} from "./WindowService";
import { ChildProcess, spawn } from "child_process";
import { broadcastToWindows } from "./utils";
import { buildInputFileMessages } from "./utils";
import type { ContextFile } from "../src/types/context";
import { restartToUpdate } from "../src/auto-updater";
import { handleDoubleTapTab, cleanupDoubleTapState } from "./DoubleTapHandler";
import log from "electron-log";
import * as path from "path";
import { getInternalSetting, setInternalSetting } from "./InternalSettings";
import { InternalSettingsShape, InternalSettingKey } from "../shared/types/settings";

interface IpcHandlerDependencies {
  getMainWindow: () => BrowserWindow | null;
  getComputer: () => Computer | null;
  setComputer: (computer: Computer | null) => void;
  getAgent: () => Agent | null;
  setAgent: (agent: Agent | null) => void;
  getConversationItems: () => ApiMessage[];
  setConversationItems: (items: ApiMessage[]) => void;
  addConversationItems: (items: ApiMessage[]) => void;
  acknowledgeSafetyCheckCallback: (message: string) => boolean;
  getConversationId: () => string | null;
  setConversationId: (id: string) => void;
}

let clickMonitorProcess: ChildProcess | null = null;
let keyboardMonitorProcess: ChildProcess | null = null;
let insertChain: Promise<void> = Promise.resolve();

// ============================================================================
// Keyboard Monitoring Functions (Swift Subprocess)
// ============================================================================

/**
 * Get the path to the macOS subprocess binary
 */
function getMacSubprocessPath(): string {
  const isDev = !app.isPackaged;

  if (isDev) {
    return path.join(__dirname, "../../subprocess/mac_subprocess");
  } else {
    return path.join(process.resourcesPath, "subprocess", "mac_subprocess");
  }
}

/**
 * Start the keyboard monitoring subprocess
 */
function startKeyboardMonitoring(deps: IpcHandlerDependencies, configJson?: string): boolean {
  if (keyboardMonitorProcess) {
    log.info("🎹 Keyboard monitoring already running");
    return true;
  }

  try {
    // Windows: spawn PowerShell helper script
    if (process.platform === "win32") {
      const fs = require("fs");
      // Locate ForegroundAppInfo.exe similar to getFrontmostAppInfo
      const packagedHelperPath = path.join(
        process.resourcesPath || process.cwd(),
        "subprocess",
        "ForegroundAppInfo",
        "ForegroundAppInfo.exe"
      );
      let helperPath = packagedHelperPath;
      if (!fs.existsSync(packagedHelperPath)) {
        const devPaths = [
          // prebuilt helper dropped directly in subprocess/ForegroundAppInfo
          path.join(process.cwd(), "subprocess", "ForegroundAppInfo", "ForegroundAppInfo.exe"),
          // development build output
          path.join(
            process.cwd(),
            "subprocess",
            "ForegroundAppInfo",
            "bin",
            "Release",
            "net8.0-windows",
            "win-x64",
            "ForegroundAppInfo.exe"
          ),
          // published single-file output
          path.join(
            process.cwd(),
            "subprocess",
            "ForegroundAppInfo",
            "bin",
            "Release",
            "net8.0-windows",
            "win-x64",
            "publish",
            "ForegroundAppInfo.exe"
          ),
        ];
        helperPath = devPaths.find((p: string) => fs.existsSync(p)) || "";
      }

      if (!helperPath || !fs.existsSync(helperPath)) {
        log.error(
          `🎹 ForegroundAppInfo.exe not found for keyboard monitor. Expected packaged at ${packagedHelperPath}`
        );
        return false;
      }

      log.info(`🎹 Starting Windows keyboard monitoring via ${helperPath} keyboard-monitor`);
      const args: string[] = ["keyboard-monitor"];
      if (configJson && typeof configJson === "string" && configJson.length > 0) {
        try {
          const b64 = Buffer.from(configJson, "utf8").toString("base64");
          args.push("--config-b64", b64);
        } catch {}
      }
      keyboardMonitorProcess = spawn(helperPath, args, {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });

      let stdoutBuffer = "";
      let isFirstMessage = true;
      keyboardMonitorProcess.stdout?.on("data", (data) => {
        stdoutBuffer += data.toString();

        let newlineIndex = stdoutBuffer.indexOf("\n");
        while (newlineIndex >= 0) {
          const rawLine = stdoutBuffer.slice(0, newlineIndex);
          stdoutBuffer = stdoutBuffer.slice(newlineIndex + 1);
          newlineIndex = stdoutBuffer.indexOf("\n");

          const line = rawLine.trim();
          if (!line) continue;

          // The first message is a startup status JSON; ignore it for event dispatch
          if (isFirstMessage) {
            isFirstMessage = false;
            continue;
          }

          try {
            const event = JSON.parse(line);
            if (event.action && event.state) {
              log.info(`🎹 Keyboard event: ${event.action} ${event.state}`);
              const mainWindow = deps.getMainWindow?.();
              try {
                broadcastToWindows("keyboard-shortcut-hold", event, mainWindow || undefined);
              } catch (e) {
                log.error(`🎹 Keyboard monitoring broadcast error: ${e}`);
              }
            }
          } catch (e) {
            log.error(`🎹 Keyboard monitoring event parse error: ${e}`);
          }
        }
      });

      keyboardMonitorProcess.stderr?.on("data", (data) => {
        log.error(`🎹 Keyboard monitoring error: ${data.toString()}`);
      });

      keyboardMonitorProcess.on("exit", (code, signal) => {
        const pending = (stdoutBuffer || "").trim();
        if (pending) {
          try {
            const event = JSON.parse(pending);
            if (event.action && event.state) {
              const mainWindow = deps.getMainWindow?.();
              try {
                broadcastToWindows("keyboard-shortcut-hold", event, mainWindow || undefined);
              } catch (e) {
                log.error(`🎹 Keyboard monitoring broadcast error (exit flush): ${e}`);
              }
            }
          } catch {}
        }
        log.info(
          `🎹 Windows keyboard monitoring process exited with code ${code}, signal ${signal}`
        );
        keyboardMonitorProcess = null;
      });

      keyboardMonitorProcess.on("error", (error) => {
        log.error(`🎹 Keyboard monitoring process error: ${error}`);
        keyboardMonitorProcess = null;
      });

      log.info("🎹 Windows keyboard monitoring started successfully");
      return true;
    }

    // macOS: spawn Swift subprocess
    const subprocessPath = getMacSubprocessPath();
    log.info(`🎹 Starting keyboard monitoring subprocess: ${subprocessPath}`);

    const args: string[] = ["startKeyboardMonitoring"];
    if (configJson) {
      args.push(configJson);
    }
    keyboardMonitorProcess = spawn(subprocessPath, args);

    let stdoutBuffer = "";
    keyboardMonitorProcess.stdout?.on("data", (data) => {
      stdoutBuffer += data.toString();

      // Process complete lines and keep any partial line in the buffer
      let newlineIndex = stdoutBuffer.indexOf("\n");
      while (newlineIndex >= 0) {
        const rawLine = stdoutBuffer.slice(0, newlineIndex);
        stdoutBuffer = stdoutBuffer.slice(newlineIndex + 1);
        newlineIndex = stdoutBuffer.indexOf("\n");

        const line = rawLine.trim();
        if (!line) continue;

        try {
          const event = JSON.parse(line);
          if (event.action && event.state) {
            log.info(`🎹 Keyboard event: ${event.action} ${event.state}`);
            const mainWindow = deps.getMainWindow?.();
            try {
              broadcastToWindows("keyboard-shortcut-hold", event, mainWindow || undefined);
            } catch (e) {
              log.error(`🎹 Keyboard monitoring broadcast error: ${e}`);
            }
          }
        } catch (e) {
          log.error(`🎹 Keyboard monitoring event parse error: ${e}`);
        }
      }
    });

    keyboardMonitorProcess.stderr?.on("data", (data) => {
      log.error(`🎹 Keyboard monitoring error: ${data.toString()}`);
    });

    keyboardMonitorProcess.on("exit", (code, signal) => {
      // Attempt to parse any remaining buffered line on exit
      const pending = (stdoutBuffer || "").trim();
      if (pending) {
        try {
          const event = JSON.parse(pending);
          if (event.action && event.state) {
            const mainWindow = deps.getMainWindow?.();
            try {
              broadcastToWindows("keyboard-shortcut-hold", event, mainWindow || undefined);
            } catch (e) {
              log.error(`🎹 Keyboard monitoring broadcast error (exit flush): ${e}`);
            }
          }
        } catch (e) {
          log.error(`🎹 Keyboard monitoring final buffer parse error: ${e}`);
        }
      }
      log.info(`🎹 Keyboard monitoring process exited with code ${code}, signal ${signal}`);
      keyboardMonitorProcess = null;
    });

    keyboardMonitorProcess.on("error", (error) => {
      log.error(`🎹 Keyboard monitoring process error: ${error}`);
      keyboardMonitorProcess = null;
    });

    log.info("🎹 Keyboard monitoring started successfully");
    return true;
  } catch (error) {
    log.error(`🎹 Failed to start keyboard monitoring: ${error}`);
    keyboardMonitorProcess = null;
    return false;
  }
}

/**
 * Stop the keyboard monitoring subprocess
 */
function stopKeyboardMonitoring(): boolean {
  if (!keyboardMonitorProcess) {
    return true;
  }

  try {
    log.info("🎹 Stopping keyboard monitoring subprocess");
    // For Windows PowerShell helper, signal stop via stdin first
    if (process.platform === "win32" && keyboardMonitorProcess.stdin) {
      try {
        keyboardMonitorProcess.stdin.write("stop\n");
      } catch {}
    }
    keyboardMonitorProcess.kill();
    keyboardMonitorProcess = null;
    log.info("🎹 Keyboard monitoring stopped successfully");
    return true;
  } catch (error) {
    log.error(`🎹 Failed to stop keyboard monitoring: ${error}`);
    return false;
  }
}

/**
 * Cleanup keyboard monitoring on app exit
 */
function cleanupKeyboardMonitoring(): void {
  stopKeyboardMonitoring();
}

export function setupIpcHandlers(deps: IpcHandlerDependencies) {
  async function initializeKeyboardShortcuts(): Promise<boolean> {
    try {
      if (process.platform === "win32") {
        const started = startKeyboardMonitoring(deps);
        return started;
      }
      let computer = deps.getComputer();
      if (!computer) {
        computer = new MacOSComputer();
        deps.setComputer(computer);
      }
      const hasAccess = await computer.checkAccessibilityPermissions();
      if (!hasAccess) {
        log.info("🎹 Skipping keyboard monitor start: accessibility not granted");
        return false;
      }

      let shortcuts = await getInternalSetting("shortcuts.hold.mac");
      if (!Array.isArray(shortcuts) || shortcuts.length === 0) {
        shortcuts = [
          {
            action: "voice-normal-hold",
            keyCodes: [61],
            requiresCmd: false,
            requiresShift: false,
            requiresFn: false,
          },
          {
            action: "voice-autoinsert-hold",
            keyCodes: [],
            requiresCmd: false,
            requiresShift: false,
            requiresFn: true,
          },
        ];
        await setInternalSetting("shortcuts.hold.mac", shortcuts);
      }

      stopKeyboardMonitoring();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const started = startKeyboardMonitoring(deps, JSON.stringify(shortcuts));
      return started;
    } catch (error) {
      log.error(`🎹 Error initializing keyboard shortcuts (internal): ${error}`);
      return false;
    }
  }

  ipcMain.handle("updater:restart", async () => {
    try {
      restartToUpdate();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle(
    "send-message",
    async (
      event,
      message: string,
      screenshots?: string[],
      context?: { appContexts?: AdditionalAppContext[]; files?: ContextFile[] }
    ) => {
      const agent = deps.getAgent();
      const mainWindow = BrowserWindow.getAllWindows()[0];

      if (!agent) {
        log.error("❌ Agent not started");
        throw new Error("Agent not started");
      }

      log.info("✅ Agent exists, processing message...");

      const hasFiles = context?.files && context.files.length > 0;

      try {
        const conversationItems = deps.getConversationItems();

        conversationItems.push({
          role: ConversationRole.User,
          response: { type: "content", content: message },
        });

        if (screenshots && screenshots.length > 0) {
          screenshots.forEach((screenshot, index) => {
            conversationItems.push({
              role: ConversationRole.User,
              response: {
                type: "image",
                content: `Screenshot ${index + 1}`,
                imageUrl: screenshot,
              },
            });
          });
        }

        log.info(
          `📝 Added screenshot messages to conversation, total items: ${conversationItems.length}`
        );

        if (hasFiles) {
          context.files.forEach((f) => {
            log.info(`📝 Adding file to conversation: ${f.name}`);
            const msg = buildInputFileMessages(f);
            if (msg) {
              conversationItems.push(msg);
            }
          });
        }

        log.info(`📝 Added message to conversation, total items: ${conversationItems.length}`);

        const originalCallback = agent.messageStreamCallback;
        const originalContentCallback = agent.contentStreamCallback;

        let isStreamingContent = false;

        agent.messageStreamCallback = (streamedMessage: ApiMessage) => {
          deps.addConversationItems([streamedMessage]);

          if (streamedMessage.role === ConversationRole.Agent) {
            log.info(
              `🎯 Streaming assistant response to renderer: ${JSON.stringify(streamedMessage)}`
            );

            if (streamedMessage.response.type === "content" && isStreamingContent) {
              isStreamingContent = false;
              broadcastToWindows(
                "agent-content-complete",
                streamedMessage.response.content,
                mainWindow || undefined
              );
            } else {
              broadcastToWindows("agent-message", streamedMessage, mainWindow || undefined);
            }
          }

          if (originalCallback) {
            originalCallback(streamedMessage);
          }
        };

        // Set up content streaming callback for token-by-token streaming
        agent.contentStreamCallback = (content: string) => {
          if (!isStreamingContent) {
            isStreamingContent = true;
            try {
              broadcastToWindows("agent-content-start", undefined, mainWindow || undefined);
            } catch {}
          }
          try {
            broadcastToWindows("agent-content-chunk", content, mainWindow || undefined);
          } catch {}

          if (originalContentCallback) {
            originalContentCallback(content);
          }
        };

        const outputItems = await agent.runFullTurn({
          inputItems: conversationItems,
          printSteps: true,
          hasAttachedFiles: hasFiles,
        });

        try {
          broadcastToWindows("agent-completed", undefined, mainWindow || undefined);
        } catch {}

        agent.messageStreamCallback = originalCallback;
        agent.contentStreamCallback = originalContentCallback;

        return outputItems;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("Error processing message:", errorMessage);
        try {
          broadcastToWindows("agent-error", errorMessage, mainWindow || undefined);
        } catch {}
        //throw error;
      }
    }
  );

  ipcMain.handle("take-screenshot", async () => {
    const computer = deps.getComputer();
    const mainWindow = BrowserWindow.getAllWindows()[0];

    try {
      const screenshot = await computer.screenshot();
      mainWindow?.webContents.send("screenshot", screenshot);
      return screenshot;
    } catch (error) {
      console.error("Error taking screenshot:", error);
      throw error;
    }
  });

  ipcMain.handle("start-agent", async (event, options: any = {}) => {
    log.info(`🎯 IPC start-agent called with options: ${options}`);
    const mainWindow = BrowserWindow.getAllWindows()[0];

    try {
      if (options.conversationId) {
        deps.setConversationId(options.conversationId);
      }

      const computer = deps.getComputer();

      const toolRegistry = new ToolRegistry();
      const tools = await toolRegistry.getAllTools();

      const agent = new Agent({
        computer,
        tools,
        acknowledgeSafetyCheckCallback: deps.acknowledgeSafetyCheckCallback,
        systemPrompt: options.systemPrompt,
        provider: options.provider || AIProvider.Anthropic,
        model: options.model,
        conversationId: deps.getConversationId() || undefined,
        computerUseEnabled: options.computerUseEnabled,
        selectedAgentId: options.selectedAgentId,
        streamingEnabled: true, // Enable streaming by default
      });

      deps.setAgent(agent);

      deps.setConversationItems([]);

      log.info("Agent started successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`Error starting agent: ${errorMessage}`);
      mainWindow?.webContents.send("agent-error", errorMessage);
      throw error;
    }
  });

  // Handle stop-agent
  ipcMain.handle("stop-agent", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    const agent = deps.getAgent();

    log.info("🛑 IPC: stop-agent called");

    if (agent) {
      log.info("🛑 IPC: Stopping running agent...");
      agent.stop();
      log.info("🛑 IPC: Agent.stop() called");
    } else {
      log.info("🛑 IPC: No agent running to stop");
    }

    deps.setAgent(null);
    deps.setComputer(null);
    deps.setConversationItems([]);
    deps.setConversationId("");

    log.info("🛑 IPC: Agent stopped and cleaned up");
    // mainWindow?.webContents.send("agent-message", {
    //   role: ConversationRole.Agent,
    //   response: {
    //     type: "content",
    //     content: "Agent stopped.",
    //   },
    // });

    mainWindow?.webContents.send("agent-completed");
  });

  // Handle window controls
  ipcMain.handle("minimize-window", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    mainWindow?.minimize();
  });

  ipcMain.handle("not-always-on-top", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    mainWindow?.setAlwaysOnTop(false);
  });

  ipcMain.handle("toggle-maximize-window", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.handle("close-window", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    mainWindow?.close();
  });

  ipcMain.handle("quit-app", async () => {
    app.quit();
  });

  // Focus Electron window (bring to foreground and focus webcontents)
  ipcMain.handle("focus-window", async () => {
    try {
      const mainWindow = deps.getMainWindow?.();
      if (!mainWindow) return { success: false, error: "No main window" };
      try {
        moveWindowToCursorDisplay(mainWindow);
      } catch {}
      try {
        app.focus({ steal: true } as any);
      } catch {}
      try {
        mainWindow.show();
      } catch {}
      try {
        mainWindow.focus();
      } catch {}
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Move window to the display under the current cursor without focusing
  ipcMain.handle("move-to-cursor-display", async () => {
    try {
      const mainWindow = deps.getMainWindow?.() || BrowserWindow.getAllWindows()[0];
      if (!mainWindow) return { success: false, error: "No main window" };
      try {
        moveWindowToCursorDisplay(mainWindow);
      } catch {}
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Click-through handlers
  ipcMain.handle("enable-click-through", async () => {
    log.info("📡 IPC: enable-click-through called");
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      log.info("📡 IPC: Setting mainWindow to ignore mouse events (click-through enabled)");
      win.setIgnoreMouseEvents(true, { forward: true });
    } else {
      log.info("📡 IPC: mainWindow not found when enabling click-through");
    }
  });

  ipcMain.handle("disable-click-through", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    if (mainWindow) {
      mainWindow.setIgnoreMouseEvents(false, { forward: true });
    }
  });

  ipcMain.handle("screen-share:set-hidden", async (_event, hidden: boolean) => {
    setScreenShareHiddenPreference(!!hidden);
    return { success: true };
  });

  ipcMain.handle("screen-share:prepare", async () => {
    prepareWindowForScreenshot();
    return { success: true };
  });

  ipcMain.handle("screen-share:restore", async () => {
    restoreWindowAfterScreenshot();
    return { success: true };
  });

  // Handle run-terminal-command
  ipcMain.handle("run-terminal-command", async (event, command: string, undoCommand: string) => {
    log.info(`📡 IPC: run-terminal-command called with: ${command}`);
    const computer = deps.getComputer();

    try {
      log.info("📡 IPC: Calling computer.runTerminalCommand()");
      const result = await computer.runTerminalCommand(command, undoCommand);
      log.info(`📡 IPC: runTerminalCommand result: ${result}`);
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`📡 IPC: Error running terminal command: ${errorMessage}`);
      throw error;
    }
  });

  // Insert/Type text into frontmost app helpers
  ipcMain.handle("computer-type-text", async (_event, text: string) => {
    const job = async () => {
      const computer = deps.getComputer();
      await computer.type(text || "");
      await computer.wait(30); // small wait
      return { success: true };
    };

    const run = insertChain.then(job).catch((err) => {
      log.error(`computer-type-text failed in queue: ${err}`);
      return { success: false, error: String(err) };
    });

    insertChain = run.then(() => {}).catch(() => {});
    return run;
  });
  ipcMain.handle("computer-insert-text", async (_event, text: string) => {
    const job = async () => {
      const computer = deps.getComputer();
      const keys = process.platform === "win32" ? ["ctrl", "v"] : ["cmd", "v"];
      clipboard.writeText(text || "");
      await computer.wait(120);
      await computer.keypress(keys);
      await computer.wait(60);
      return { success: true };
    };

    const run = insertChain.then(job).catch((err) => {
      log.error(`computer-insert-text failed in queue: ${err}`);
      return { success: false, error: String(err) };
    });
    insertChain = run.then(() => {}).catch(() => {});
    return run;
  });

  ipcMain.handle("focus-frontmost-app", async () => {
    try {
      const computer = deps.getComputer();
      const info = await computer.getFrontmostAppInfo();
      const appName = info?.appName || "";
      if (!appName) return { success: false, error: "No frontmost app detected" };
      await computer.switchToApplication(appName);
      return { success: true, appName };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Keypress passthrough (e.g., send a Tab to the active app)
  ipcMain.handle("computer-keypress", async (_event, keys: string[]) => {
    try {
      const computer = deps.getComputer();
      await computer.keypress(keys || []);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("check-accessibility-permissions", async () => {
    const computer = deps.getComputer();

    try {
      const hasPermissions = await computer.checkAccessibilityPermissions();
      return hasPermissions;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.info(`Error checking accessibility permissions: ${errorMessage}`);
      return false;
    }
  });

  ipcMain.handle("request-accessibility-permissions", async () => {
    const computer = deps.getComputer();
    try {
      const hasPermissions = await computer.requestAccessibilityPermissions();
      if (hasPermissions) {
        await initializeKeyboardShortcuts();
      }
      return hasPermissions;
    } catch (error) {
      log.error(`Failed to request accessibility permissions: ${error}`);
      return false;
    }
  });

  ipcMain.handle("get-frontmost-app-info", async () => {
    try {
      const computer = deps.getComputer();

      if (typeof computer.getFrontmostAppInfo === "function") {
        // On macOS, ensure accessibility permissions before attempting frontmost info
        if (process.platform !== "win32") {
          try {
            const hasAccess = await computer.checkAccessibilityPermissions();
            if (!hasAccess) {
              try {
                await computer.requestAccessibilityPermissions();
              } finally {
              }
            }
          } catch {}
        }
        const info = await computer.getFrontmostAppInfo();
        return { success: true, info };
      }

      // Fallback only if native/helper returns nothing
      const appName = await computer.getActiveApplication();
      return {
        success: true,
        info: { appName: appName || "", windowTitle: "", appIcon: "", textContent: "" },
      };
    } catch (error) {
      log.error(`Failed to get frontmost app info: ${error}`);
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("list-running-windows", async () => {
    try {
      const computer = deps.getComputer();
      const list = await computer.listRunningWindows();
      return { success: true, windows: list };
    } catch (error) {
      log.error(`Failed to list running windows: ${error}`);
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("get-selected-text", async () => {
    try {
      const computer = deps.getComputer();
      const text = await computer.getSelectedText();
      return { success: true, text };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("is-text-input-focused", async () => {
    try {
      const computer = deps.getComputer();
      const result = await computer.getSelectedText();
      try {
        const { Shell } = require("./Shell");
        const shell = new Shell();
        const out = await shell.runMacSubprocess(["isTextInputFocused"], true);
        if (out?.success && typeof out.result === "string") {
          return { success: true, focused: out.result === "true" };
        }
      } catch {}

      return { success: true, focused: !!result };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("get-clipboard-text", async () => {
    try {
      const computer = deps.getComputer();
      const text = await computer.getClipboardText();
      return { success: true, text };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("check-screen-recording-permissions", async () => {
    try {
      log.info("📡 IPC: check-screen-recording-permissions called");

      const { desktopCapturer } = require("electron");
      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 1, height: 1 }, // Minimal size for permission check
      });

      const hasPermissions = sources.length > 0;
      log.info(`📡 IPC: Screen recording permissions: ${hasPermissions}`);
      return hasPermissions;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.warn("📡 IPC: Error checking screen recording permissions:", errorMessage);
      return false;
    }
  });

  ipcMain.handle(
    "register-keyboard-shortcut",
    async (event, accelerator: string, action: string) => {
      try {
        try {
          globalShortcut.unregister(accelerator);
        } catch {}

        const ret = globalShortcut.register(accelerator, () => {
          log.info(`🎹 Global shortcut ${accelerator} triggered for action: ${action}`);

          if (accelerator === "Tab" && action === "tab-pressed") {
            const handled = handleDoubleTapTab(deps, action);
            if (handled) return;
          }

          try {
            const mainWindow = deps.getMainWindow?.();
            const delivered = broadcastToWindows(
              "keyboard-shortcut",
              action,
              mainWindow || undefined
            );
            if (!delivered) {
              log.error(
                `🎹 No windows to receive shortcut '${accelerator}'. Unregistering this shortcut.`
              );
              try {
                globalShortcut.unregister(accelerator);
              } catch (e) {
                log.error(`🎹 Failed to unregister shortcut ${accelerator}: ${e}`);
              }
            }
          } catch (err) {
            log.error(
              `🎹 Error handling shortcut '${accelerator}' dispatch. Unregistering. ${err}`
            );
            try {
              globalShortcut.unregister(accelerator);
            } catch {}
          }
        });

        if (!ret) {
          log.error(`🎹 Failed to register global shortcut: ${accelerator}`);
          return false;
        }

        log.info(`🎹 Successfully registered global shortcut: ${accelerator} -> ${action}`);
        return true;
      } catch (error) {
        log.error(`🎹 Error registering shortcut ${accelerator}: ${error}`);
        return false;
      }
    }
  );

  ipcMain.handle("register-hold-shortcut", async (event, accelerator: string, action: string) => {
    try {
      log.info(`🎹 Registering hold shortcut: ${accelerator} -> ${action}`);

      const started = startKeyboardMonitoring(deps);

      log.info(`Registering hold shortcut: ${accelerator} -> ${action} result: ${started}`);
      return started;
    } catch (error) {
      log.error(`🎹 Error registering hold shortcut ${accelerator}: ${error}`);
      return false;
    }
  });

  ipcMain.handle("unregister-hold-shortcut", async (event, accelerator: string) => {
    try {
      log.info(`🎹 Unregistering hold shortcut: ${accelerator}`);
      stopKeyboardMonitoring();
      return true;
    } catch (error) {
      log.error(`🎹 Error unregistering hold shortcut ${accelerator}: ${error}`);
      return false;
    }
  });

  ipcMain.handle("is-packaged", async () => {
    return app.isPackaged;
  });

  ipcMain.handle("unregister-keyboard-shortcut", async (event, accelerator: string) => {
    try {
      globalShortcut.unregister(accelerator);

      if (accelerator === "Tab") {
        cleanupDoubleTapState();
      }

      log.info(`🎹 Unregistered global shortcut: ${accelerator}`);
      return true;
    } catch (error) {
      log.error(`🎹 Error unregistering shortcut ${accelerator}: ${error}`);
      return false;
    }
  });

  ipcMain.handle("unregister-all-shortcuts", async () => {
    try {
      globalShortcut.unregisterAll();

      cleanupDoubleTapState();

      log.info("🎹 Unregistered all global shortcuts and cleaned up double-tap state");
      return true;
    } catch (error) {
      log.error(`🎹 Error unregistering all shortcuts: ${error}`);
      return false;
    }
  });

  // Initialize keyboard shortcuts on app start (mac)
  ipcMain.handle("init-keyboard-shortcuts", async () => {
    try {
      if (process.platform === "win32") {
        // Load Windows shortcuts from store; if none, provide sensible defaults
        let shortcuts = await getInternalSetting("shortcuts.hold.win");
        if (!Array.isArray(shortcuts) || shortcuts.length === 0) {
          shortcuts = [
            {
              action: "voice-normal-hold",
              keyCodes: [62],
              requiresCmd: false,
              requiresShift: false,
              requiresFn: false,
            },
            {
              action: "voice-autoinsert-hold",
              keyCodes: [58],
              requiresCmd: false,
              requiresShift: false,
              requiresFn: false,
            },
          ];
          await setInternalSetting("shortcuts.hold.win", shortcuts);
        }
        stopKeyboardMonitoring();
        await new Promise((resolve) => setTimeout(resolve, 150));
        const started = startKeyboardMonitoring(deps, JSON.stringify(shortcuts));
        return { success: started, shortcuts };
      }

      let shortcuts = await getInternalSetting("shortcuts.hold.mac");
      if (!Array.isArray(shortcuts) || shortcuts.length === 0) {
        // Set defaults if none exist
        shortcuts = [
          {
            action: "voice-normal-hold",
            keyCodes: [61],
            requiresCmd: false,
            requiresShift: false,
            requiresFn: false,
          },
          {
            action: "voice-autoinsert-hold",
            keyCodes: [],
            requiresCmd: false,
            requiresShift: false,
            requiresFn: true,
          },
        ];
        await setInternalSetting("shortcuts.hold.mac", shortcuts);
      }

      // Start keyboard monitoring with the shortcuts
      log.info(`🎹 Initializing keyboard shortcuts: ${JSON.stringify(shortcuts)}`);
      stopKeyboardMonitoring();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const started = startKeyboardMonitoring(deps, JSON.stringify(shortcuts));

      return { success: started, shortcuts };
    } catch (error) {
      log.error(`🎹 Error initializing keyboard shortcuts: ${error}`);
      return { success: false, error: String(error) };
    }
  });

  // Shortcuts get/set (mac only)
  ipcMain.handle("shortcuts:get", async () => {
    try {
      const key = process.platform === "win32" ? "shortcuts.hold.win" : "shortcuts.hold.mac";
      const val = await getInternalSetting(key);
      return { success: true, shortcuts: val || null };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("shortcuts:set", async (_event, shortcuts: any[]) => {
    try {
      const key = process.platform === "win32" ? "shortcuts.hold.win" : "shortcuts.hold.mac";
      await setInternalSetting(key, shortcuts || []);

      log.info(`🎹 Restarting keyboard monitor with new shortcuts: ${JSON.stringify(shortcuts)}`);
      stopKeyboardMonitoring();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const configJson = JSON.stringify(shortcuts || []);
      startKeyboardMonitoring(deps, configJson);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  app.on("will-quit", () => {
    try {
      globalShortcut.unregisterAll();

      cleanupDoubleTapState();

      // Clean up keyboard monitoring subprocess
      cleanupKeyboardMonitoring();

      log.info("🎹 Unregistered all global shortcuts and cleaned up on app will-quit");
    } catch (error) {
      log.error(`🎹 Error unregistering shortcuts on will-quit: ${error}`);
    }
  });

  ipcMain.handle("hide-window-buttons", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    if (!mainWindow) return;
    if (
      process.platform === "darwin" &&
      typeof mainWindow.setWindowButtonVisibility === "function"
    ) {
      mainWindow.setWindowButtonVisibility(false);
    }
  });

  ipcMain.handle("show-window-buttons", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    if (!mainWindow) return;
    if (
      process.platform === "darwin" &&
      typeof mainWindow.setWindowButtonVisibility === "function"
    ) {
      mainWindow.setWindowButtonVisibility(true);
    }
  });

  // Clear conversation handler
  ipcMain.handle("clear-conversation", async () => {
    log.info("💬 IPC: clear-conversation called");
    try {
      // Clear conversation items
      deps.setConversationItems([]);
      log.info("💬 IPC: Conversation items cleared");
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`💬 IPC: Error clearing conversation: ${errorMessage}`);
      throw error;
    }
  });

  // Auth
  ipcMain.handle("auth:get-token", async () => {
    const token = await authService.getAccessToken();
    return token;
  });

  ipcMain.handle("auth:refresh-tokens", async () => {
    try {
      await authService.refreshTokens();
      const token = await authService.getAccessToken();
      return { success: true, token };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`Auth refresh failed: ${errorMessage}`);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle("auth:get-profile", async () => {
    const existing = await authService.getProfile();
    if (existing) return existing;
    await authService.refreshTokens();
    return authService.getProfile();
  });

  ipcMain.handle("auth:log-out", async () => {
    createLogoutWindow();
  });

  // API keys
  ipcMain.handle("api:get-key", async (_event, provider: string) => {
    try {
      const keyMap: Record<string, string> = {
        anthropic: "apiKeys:claude",
        openai: "apiKeys:openai",
        deepgram: "apiKeys:deepgram",
      };
      const settingKey = keyMap[provider];
      if (!settingKey) return { success: false, error: "Unknown provider" };
      const value = await getInternalSetting(settingKey as any);
      return { success: true, value: value || "" };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("api:set-key", async (_event, provider: string, key: string) => {
    try {
      const keyMap: Record<string, string> = {
        anthropic: "apiKeys:claude",
        openai: "apiKeys:openai",
        deepgram: "apiKeys:deepgram",
      };
      const settingKey = keyMap[provider];
      if (!settingKey) return { success: false, error: "Unknown provider" };
      await setInternalSetting(settingKey as any, key);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Screen recording
  ipcMain.handle("get-screen-sources", async () => {
    try {
      log.info("📺 IPC: get-screen-sources called");

      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 1920, height: 1080 },
      });
      log.info(`📺 IPC: Found ${sources.length} screen sources`);
      return sources.map((source) => ({
        id: source.id,
        name: source.name,
        thumbnail: source.thumbnail.toDataURL(),
      }));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`📺 IPC: Error getting screen sources: ${errorMessage}`);
      throw error;
    }
  });

  ipcMain.handle("start-click-monitoring", async () => {
    const mainWindow = BrowserWindow.getAllWindows()[0];
    const computer = deps.getComputer();

    if (clickMonitorProcess) {
      log.info("📍 IPC: Click monitoring already running");
      return { success: true };
    }

    try {
      log.info("📍 IPC: Starting click monitoring subprocess...");

      const result = await computer.startClickMonitoring();

      if (!result.success || !result.process) {
        log.error("📍 IPC: Failed to start click monitoring");
        return { success: false, error: "Failed to start click monitoring process" };
      }

      clickMonitorProcess = result.process;

      let isFirstMessage = true;

      clickMonitorProcess.stdout?.on("data", (data: Buffer) => {
        const output = data.toString().trim();

        if (isFirstMessage) {
          // First message is the startup response - we don't send this to renderer
          log.info(`📍 IPC: Click monitoring startup response: ${output}`);
          isFirstMessage = false;
          return;
        }

        // Subsequent messages are click events - send to renderer
        try {
          const clickEvent = JSON.parse(output);
          log.info(
            `📍 IPC: Click event: ${clickEvent.button} at (${clickEvent.x}, ${clickEvent.y})`
          );
          mainWindow?.webContents.send("click-event", clickEvent);
        } catch (e) {
          log.error(`📍 IPC: Failed to parse click event: ${output}`);
        }
      });

      clickMonitorProcess.stderr?.on("data", (data: Buffer) => {
        log.error(`📍 IPC: Click monitor error: ${data.toString()}`);
      });

      clickMonitorProcess.on("close", (code: number) => {
        log.info(`📍 IPC: Click monitor process closed with code: ${code}`);
        clickMonitorProcess = null;
      });

      clickMonitorProcess.on("error", (error: Error) => {
        log.error(`📍 IPC: Failed to start click monitoring: ${error}`);
        clickMonitorProcess = null;
      });

      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`📍 IPC: Error starting click monitoring: ${errorMessage}`);
      clickMonitorProcess = null;
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle("stop-click-monitoring", async () => {
    try {
      if (clickMonitorProcess) {
        log.info("📍 IPC: Stopping click monitoring...");

        // For Windows, send "stop" command to PowerShell process
        if (process.platform === "win32" && clickMonitorProcess.stdin) {
          clickMonitorProcess.stdin.write("stop\n");
          // Give it a moment to clean up
          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        clickMonitorProcess.kill();
        clickMonitorProcess = null;
        log.info("📍 IPC: Click monitoring stopped");
      }
      return { success: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      log.error(`📍 IPC: Error stopping click monitoring: ${errorMessage}`);
      return { success: false, error: errorMessage };
    }
  });

  // External links
  ipcMain.handle("open-external", async (event, url: string) => {
    try {
      await shell.openExternal(url);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error("🔗 IPC: Error opening external URL:", errorMessage);
      throw error;
    }
  });

  // Show item in folder
  ipcMain.handle("show-item-in-folder", async (event, filePath: string) => {
    try {
      shell.showItemInFolder(filePath);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error("📁 IPC: Error showing item in folder:", errorMessage);
      throw error;
    }
  });

  // File search and open dialog
  ipcMain.handle("files:search", async (_event, query: string, _options: any) => {
    try {
      if (process.platform === "darwin") {
        const { execFile } = require("child_process");
        const path = require("path");
        const mdfindPath = "/usr/bin/mdfind";

        const run = () =>
          new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
            execFile(
              mdfindPath,
              [query],
              { maxBuffer: 10 * 1024 * 1024 },
              (err: any, stdout: string, stderr: string) => {
                if (err) return reject(err);
                resolve({ stdout, stderr });
              }
            );
          });

        const { stdout } = await run();
        const lines = (stdout || "").split("\n").filter(Boolean);
        const results = lines.map((p: string) => ({ path: p, name: path.basename(p) }));
        return { success: true, results };
      }
      return { success: true, results: [] };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("files:pick", async (_event, options: any) => {
    try {
      const { dialog } = require("electron");
      const win = BrowserWindow.getAllWindows()[0];
      const res = await dialog.showOpenDialog(win, {
        properties: ["openFile", "multiSelections"],
        ...options,
      });
      if (res.canceled) return { success: true, files: [] };
      const path = require("path");
      const files = (res.filePaths || []).map((p: string) => ({ path: p, name: path.basename(p) }));
      return { success: true, files };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("get-current-screen-id", async () => {
    const screenId = getCurrentScreenId();
    return screenId;
  });

  ipcMain.handle("onboarding:is-complete", async () => {
    try {
      const completed = await isOnboardingComplete();
      return { success: true, completed };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("onboarding:get-profile", async () => {
    try {
      const profile = await getOnboardingProfile();
      return { success: true, profile };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("onboarding:save-profile", async (event, profile) => {
    try {
      await saveOnboardingProfile(profile);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("onboarding:mark-complete", async () => {
    try {
      await markOnboardingComplete();
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Triggered when the user completes the Permissions step during onboarding (mac)
  ipcMain.handle("permissions:step-complete", async () => {
    try {
      if (process.platform === "win32") {
        return { success: true };
      }
      const started = await initializeKeyboardShortcuts();
      return { success: started };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Settings: auto indexing
  ipcMain.handle("settings:get-auto-indexing-enabled", async () => {
    try {
      const enabled = await getAutoIndexingEnabled();
      return { success: true, enabled };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("settings:set-auto-indexing-enabled", async (_event, enabled: boolean) => {
    try {
      await setAutoIndexingEnabledSetting(!!enabled);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Internal settings
  ipcMain.handle("internal:get-setting", async (_event, key: InternalSettingKey) => {
    try {
      const value = await getInternalSetting(key);
      return { success: true, value };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("internal:set-setting", async (_event, key: InternalSettingKey, value: any) => {
    try {
      await setInternalSetting(key, value);
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  // Platform info handler
  ipcMain.handle("platform:get-info", async () => {
    try {
      const platform = process.platform;
      const isWindows = platform === "win32";
      const isPackaged = app.isPackaged;
      const version = app.getVersion();
      return { success: true, platform, isWindows, isPackaged, version };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle("open-permissions-window", async () => {
    createPermissionsWindow();
    return { success: true };
  });

  ipcMain.handle("close-permissions-window", async () => {
    closePermissionsWindow();
    return { success: true };
  });

  // Windows admin check (temporarily commented out)
  /*
  ipcMain.handle("windows:is-admin", async () => {
    try {
      if (process.platform !== "win32") {
        return { success: true, isAdmin: true };
      }

      // For Windows, check if running as admin
      const { exec } = require("child_process");
      return new Promise((resolve) => {
        exec("net session >nul 2>&1", (error: any) => {
          const isAdmin = !error;
          resolve({ success: true, isAdmin });
        });
      });
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });
  */
}
