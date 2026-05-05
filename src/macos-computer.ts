import { Computer, OS, ScreenDimensions } from "./computer";
import {
  OSCalendarAddEventResult,
  OSCalendarListEventsResult,
  OSRemindersAddResult,
  OSRemindersListResult,
} from "./types/integrations";
import { screen, desktopCapturer, nativeImage } from "electron";
import {
  getCurrentScreenId,
  prepareWindowForScreenshot,
  restoreWindowAfterScreenshot,
} from "../node-src/WindowService";
import * as robot from "robotjs";
import log from "electron-log";
import { AIProvider, MouseButton, RunningAppInfo } from "./requests/types";
import {
  shellSingleQuote,
  buildCalendarAddEventScript,
  buildCalendarListEventsScript,
  buildRemindersAddScript,
  buildRemindersListScript,
} from "./utils/applescript";

export class MacOSComputer extends Computer {
  private screenWidth: number;
  private screenHeight: number;
  private clickMonitorProcess: import("child_process").ChildProcessWithoutNullStreams | null = null;
  private activeSwiftProcesses: Set<import("child_process").ChildProcessWithoutNullStreams> =
    new Set();

  constructor() {
    super();
    const primaryDisplay = screen.getPrimaryDisplay();

    this.screenWidth = primaryDisplay.size.width;
    this.screenHeight = primaryDisplay.size.height;

    robot.setMouseDelay(10);
    robot.setKeyboardDelay(10);

    log.info(`macOS Computer initialized - Screen: ${this.screenWidth}x${this.screenHeight}`);
  }

  async screenshot(): Promise<string> {
    try {
      prepareWindowForScreenshot();
      const currentId = getCurrentScreenId();
      const displays = screen.getAllDisplays();
      const targetDisplay = displays.find((d) => d.id === currentId) || screen.getPrimaryDisplay();

      this.screenWidth = targetDisplay.size.width;
      this.screenHeight = targetDisplay.size.height;

      const [thumbnailWidth, thumbnailHeight] = this.calculateThumbnailSize(
        this.screenWidth,
        this.screenHeight
      );

      if (thumbnailWidth !== this.screenWidth || thumbnailHeight !== this.screenHeight) {
        log.info(
          `[Screenshot] Downsampling from ${this.screenWidth}x${this.screenHeight} to ${thumbnailWidth}x${thumbnailHeight}`
        );
      }

      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: {
          width: thumbnailWidth,
          height: thumbnailHeight,
        },
      });

      if (sources.length === 0) {
        throw new Error("No screen sources available");
      }

      const matching = sources.find((s: Electron.DesktopCapturerSource) => {
        try {
          return s.display_id === String(targetDisplay.id);
        } catch {}
        return false;
      });

      const source = matching || sources[0];
      const image = source.thumbnail;

      // Convert to base64 PNG
      const pngData = image.toPNG().toString("base64");
      const sizeInMB = this.calculateImageSize(pngData);
      log.info(
        `[Screenshot] Captured ${thumbnailWidth}x${thumbnailHeight} (~${sizeInMB.toFixed(2)}MB)`
      );

      return pngData;
    } catch (fallbackError) {
      log.error("Fallback screenshot failed:", fallbackError);
      const dummyImage = nativeImage.createEmpty();
      return dummyImage.toPNG().toString("base64");
    } finally {
      restoreWindowAfterScreenshot();
    }
  }

  async click(x: number, y: number, button: MouseButton = "left"): Promise<void> {
    await this.animateMouseTo(x, y);
    await this.wait(100);
    robot.mouseClick(button);
  }

  async doubleClick(x: number, y: number): Promise<void> {
    await this.animateMouseTo(x, y);
    robot.mouseClick("left", true);
  }

  async scroll(
    x: number,
    y: number,
    scrollX: number,
    scrollY: number,
    provider: AIProvider
  ): Promise<void> {
    try {
      log.info(`[Scroll] Scrolling at (${x}, ${y}) with delta (${scrollX}, ${scrollY})`);

      await this.animateMouseTo(x, y);

      await this.wait(100);

      if (provider === AIProvider.Anthropic) {
        scrollX = scrollX * 100;
        scrollY = scrollY * 100;
      }

      if (scrollX !== 0 || scrollY !== 0) {
        await this.animateScroll(scrollX, scrollY);
      }
    } catch (error) {
      log.error(`[Scroll] Scroll operation failed:`, error);
      throw error;
    }
  }

  private async animateScroll(totalScrollX: number, totalScrollY: number): Promise<void> {
    try {
      const distance = Math.sqrt(totalScrollX * totalScrollX + totalScrollY * totalScrollY);

      if (distance < 10) {
        robot.scrollMouse(totalScrollX, totalScrollY);
        return;
      }

      const animationDuration = Math.min(Math.max(distance * 3, 300), 1000);
      const steps = Math.min(Math.max(Math.floor(distance / 20), 5), 20);
      const stepDelay = animationDuration / steps;

      log.info(
        `[Scroll Animation] Scrolling (${totalScrollX}, ${totalScrollY}) in ${steps} steps over ${animationDuration}ms`
      );

      // Break scroll into incremental steps with easing
      let accumulatedX = 0;
      let accumulatedY = 0;

      for (let i = 1; i <= steps; i++) {
        const progress = i / steps;

        // Use easeOutCubic for more natural scroll deceleration
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        // Calculate target position and increment needed
        const targetX = totalScrollX * easedProgress;
        const targetY = totalScrollY * easedProgress;

        const incrementX = Math.round(targetX - accumulatedX);
        const incrementY = Math.round(targetY - accumulatedY);

        accumulatedX += incrementX;
        accumulatedY += incrementY;

        // Apply the incremental scroll
        if (incrementX !== 0 || incrementY !== 0) {
          robot.scrollMouse(incrementX, incrementY);
        }

        if (i < steps) {
          await this.wait(stepDelay);
        }
      }

      log.info(`[Scroll Animation] Completed animated scroll`);
    } catch (error) {
      log.error(`[Scroll Animation] Scroll animation failed:`, error);
      // Fallback to direct scroll
      robot.scrollMouse(totalScrollX, totalScrollY);
    }
  }

  async type(text: string): Promise<void> {
    log.info(`[Type] About to type: "${text}"`);

    // Safety: Release any stuck modifier keys before typing
    try {
      robot.keyToggle("command", "up");
      robot.keyToggle("control", "up");
      robot.keyToggle("alt", "up");
      robot.keyToggle("shift", "up");
      log.info(`[Type] Released any stuck modifier keys`);
    } catch (error) {
      log.warn(`[Type] Warning: Could not release modifier keys:`, error);
    }

    // Small delay to ensure modifiers are released
    await this.wait(50);

    try {
      robot.typeString(text);
      log.info(`[Type] Successfully typed: "${text}"`);
    } catch (error) {
      log.error(`[Type] Failed to type "${text}":`, error);
      throw error;
    }
  }

  async keypress(keys: string[]): Promise<void> {
    try {
      log.info(`[Keypress] Received keys: ${JSON.stringify(keys)}`);

      // Convert keys to robotjs format
      const convertedKeys = keys.map((key) => {
        const keyLower = key.toLowerCase();
        switch (keyLower) {
          case "cmd":
            return "command";
          case "ctrl":
            return "control";
          case "alt":
          case "option":
            return "alt";
          case "shift":
            return "shift";
          case "return":
          case "enter":
            return "enter";
          case "esc":
            return "escape";
          case "space":
            return "space";
          case "tab":
            return "tab";
          case "backspace":
            return "backspace";
          case "delete":
            return "delete";
          case "arrowup":
          case "up":
            return "up";
          case "arrowdown":
          case "down":
            return "down";
          case "arrowleft":
          case "left":
            return "left";
          case "arrowright":
          case "right":
            return "right";
          default:
            return key.toLowerCase(); // Ensure all keys are lowercase for robotjs
        }
      });

      log.info(`[Keypress] Converted keys: ${JSON.stringify(convertedKeys)}`);

      if (convertedKeys.length === 1) {
        log.info(`[Keypress] Single key tap: ${convertedKeys[0]}`);
        robot.keyTap(convertedKeys[0]);
      } else {
        // For key combinations, use modifiers
        const modifiers = convertedKeys.slice(0, -1);
        const key = convertedKeys[convertedKeys.length - 1];
        log.info(
          `[Keypress] Key combination - modifiers: ${JSON.stringify(modifiers)}, key: ${key}`
        );
        robot.keyTap(key, modifiers);
      }

      log.info(`[Keypress] Successfully executed keypress`);
    } catch (error) {
      log.error(`[Keypress] Failed for keys ${JSON.stringify(keys)}:`, error);
      throw error; // Re-throw to ensure errors bubble up
    }
  }

  async move(x: number, y: number): Promise<void> {
    try {
      await this.animateMouseTo(x, y);
    } catch (error) {
      log.error(`Move failed to (${x}, ${y}):`, error);
    }
  }

  // Animate mouse movement between current position and target
  private async animateMouseTo(targetX: number, targetY: number): Promise<void> {
    try {
      // Get current mouse position
      const currentPos = robot.getMousePos();
      const startX = currentPos.x;
      const startY = currentPos.y;

      // Calculate distance
      const deltaX = targetX - startX;
      const deltaY = targetY - startY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      // Skip animation for very small movements
      if (distance < 5) {
        robot.moveMouse(targetX, targetY);
        return;
      }

      // Animation parameters
      const animationDuration = Math.min(Math.max(distance * 2, 200), 800); // 200-800ms based on distance
      const steps = Math.min(Math.max(Math.floor(distance / 8), 10), 40); // 10-40 steps
      const stepDelay = animationDuration / steps;

      log.info(
        `[Mouse Animation] Moving from (${startX}, ${startY}) to (${targetX}, ${targetY}) in ${steps} steps over ${animationDuration}ms`
      );

      // Animate through intermediate points using easing
      for (let i = 1; i <= steps; i++) {
        const progress = i / steps;

        // Use easeOutCubic for more natural movement
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        const currentX = Math.round(startX + deltaX * easedProgress);
        const currentY = Math.round(startY + deltaY * easedProgress);

        robot.moveMouse(currentX, currentY);

        if (i < steps) {
          await this.wait(stepDelay);
        }
      }

      // Ensure we end up exactly at the target
      robot.moveMouse(targetX, targetY);
    } catch (error) {
      log.error(`Mouse animation failed:`, error);
      // Fallback to direct movement
      robot.moveMouse(targetX, targetY);
    }
  }

  async drag(path: Array<{ x: number; y: number }>): Promise<void> {
    try {
      if (path.length === 0) return;

      // Move to start position
      const start = path[0];
      robot.moveMouse(start.x, start.y);

      // Start drag
      robot.mouseToggle("down");

      // Move through path
      for (let i = 1; i < path.length; i++) {
        robot.moveMouse(path[i].x, path[i].y);
        await this.wait(50); // Small delay between moves
      }

      // End drag
      robot.mouseToggle("up");
    } catch (error) {
      log.error("Drag failed:", error);
    }
  }

  async wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  getDimensions(): ScreenDimensions {
    try {
      const currentId = getCurrentScreenId();
      const displays = screen.getAllDisplays();
      const targetDisplay = displays.find((d) => d.id === currentId) || screen.getPrimaryDisplay();
      return {
        width: targetDisplay.size.width,
        height: targetDisplay.size.height,
      };
    } catch {
      return {
        width: this.screenWidth,
        height: this.screenHeight,
      };
    }
  }

  getEnvironment(): OS {
    return "mac";
  }

  getCurrentUrl(): string {
    return "system://macos-desktop";
  }

  // Helper method to get Swift executable path
  private getSwiftExecutablePath(): string {
    const path = require("path");
    const fs = require("fs");
    const isDev = process.env.NODE_ENV === "development" || !process.resourcesPath;
    const arch = process.arch; // 'x64' on Intel, 'arm64' on Apple Silicon

    const archSuffix = arch === "x64" ? "x86_64" : arch;

    if (isDev) {
      const baseDir = path.join(__dirname, "../../subprocess");
      const archPath = path.join(baseDir, `mac_subprocess_${archSuffix}`);
      const legacyPath = path.join(baseDir, "mac_subprocess");
      if (fs.existsSync(archPath)) return archPath;
      return legacyPath;
    } else {
      // In packaged app, binaries are copied to resources root
      const archPath = path.join(process.resourcesPath, `mac_subprocess_${archSuffix}`);
      const legacyPath = path.join(process.resourcesPath, "mac_subprocess");
      if (fs.existsSync(archPath)) return archPath;
      return legacyPath;
    }
  }

  // Helper method to call Swift functions
  private async callSwiftFunction<T = unknown>(action: string, args: string[] = []): Promise<T> {
    const { spawn } = require("child_process");
    const fs = require("fs");

    const swiftExecutable = this.getSwiftExecutablePath();

    log.info(
      `[Swift] Environment: ${process.env.NODE_ENV === "development" ? "development" : "packaged"}`
    );
    log.info(`[Swift] Executable path: ${swiftExecutable}`);
    log.info(`[Swift] Action: ${action}, Args: ${JSON.stringify(args)}`);

    try {
      const executableExists = fs.existsSync(swiftExecutable);
      log.info(`[Swift] Executable exists: ${executableExists}`);

      if (!executableExists) {
        throw new Error(`Swift executable not found at: ${swiftExecutable}`);
      }
    } catch (error) {
      log.error(`[Swift] File existence check failed:`, error);
      throw error;
    }

    return new Promise((resolve, reject) => {
      log.info(`[Swift] Spawning process: ${swiftExecutable} ${action} ${args.join(" ")}`);

      const swift = spawn(swiftExecutable, [action, ...args]);
      // Track active processes so we can terminate them on app exit
      this.activeSwiftProcesses.add(swift);

      let stdout = "";
      let stderr = "";

      swift.stdout.on("data", (data: Buffer) => {
        const output = data.toString();
        stdout += output;
        log.info(`[Swift stdout] ${output.slice(0, 100).trim()}`);
      });

      swift.stderr.on("data", (data: Buffer) => {
        const output = data.toString();
        stderr += output;
        log.error(`[Swift stderr] ${output.slice(0, 100).trim()}`);
      });

      let isResolved = false;

      swift.on("close", (code: number) => {
        if (isResolved) return;
        isResolved = true;
        log.info(`[Swift] Process closed with code: ${code}`);
        log.info(`[Swift] Full stdout: ${stdout.slice(0, 100)}`);
        if (stderr) log.info(`[Swift] Full stderr: ${stderr.slice(0, 100)}`);

        clearTimeout(timeout);
        // Remove from tracking
        try {
          this.activeSwiftProcesses.delete(swift);
        } catch {}

        if (code === 0) {
          try {
            const result = JSON.parse(stdout.trim());
            if (result.success) {
              log.info(`[Swift] Success:`, result.result?.toString().slice(0, 100));
              resolve(result.result as T);
            } else {
              log.error(`[Swift] Error:`, result.error?.toString().slice(0, 100));
              reject(new Error(result.error?.toString().slice(0, 100) || "Unknown Swift error"));
            }
          } catch (parseError) {
            log.error(`[Swift] Parse error:`, String(parseError).slice(0, 100));
            log.error(`[Swift] Raw output:`, stdout.trim().slice(0, 100));
            reject(new Error(`Parse error: ${String(parseError).slice(0, 100)}`));
          }
        } else {
          log.error(`[Swift] Exit ${code}:`, stderr.slice(0, 100));
          reject(new Error(`Swift failed (${code}): ${stderr.slice(0, 100)}`));
        }
      });

      swift.on("error", (error: Error) => {
        if (isResolved) return;
        isResolved = true;
        log.error(`[Swift] Failed to spawn process:`, error);
        try {
          this.activeSwiftProcesses.delete(swift);
        } catch {}
        reject(new Error(`Failed to spawn Swift process: ${error.message}`));
      });

      // Add timeout
      const fastActions = new Set([
        "getFrontmostAppInfo",
        "getSelectedText",
        "getClipboardText",
        "listRunningWindows",
      ]);
      const timeoutMs = fastActions.has(action) ? 8000 : 120000;
      const timeout = setTimeout(() => {
        if (isResolved) return;
        isResolved = true;
        log.error(`[Swift] Process timeout after 2 minutes`);
        try {
          swift.kill("SIGTERM");
        } catch {}
        setTimeout(() => {
          try {
            swift.kill("SIGKILL");
          } catch {}
        }, 500);
        try {
          this.activeSwiftProcesses.delete(swift);
        } catch {}
        reject(new Error(`Swift process timeout (${timeoutMs}ms) for action ${action}`));
      }, timeoutMs);
    });
  }

  // Kill any still-running Swift helper processes
  public terminateAllSubProcesses(): void {
    try {
      for (const proc of Array.from(this.activeSwiftProcesses)) {
        try {
          if (!proc.killed) proc.kill("SIGTERM");
        } catch {}
        setTimeout(() => {
          try {
            if (!proc.killed) proc.kill("SIGKILL");
          } catch {}
        }, 300);
        this.activeSwiftProcesses.delete(proc);
      }
    } catch {}
  }

  // Additional macOS-specific methods
  async getActiveApplication(): Promise<string> {
    try {
      const result = await this.callSwiftFunction<string>("getActiveApplication");
      log.info(`Active application: ${result}`);
      return result;
    } catch (error) {
      log.error("Failed to get active application:", error);
      return "Unknown";
    }
  }

  async switchToApplication(appName: string): Promise<boolean> {
    try {
      log.info(`Switching to application: ${appName}`);
      const result = await this.callSwiftFunction<boolean>("switchToApplication", [appName]);
      log.info(`Successfully switched to ${appName}: ${result}`);
      return true;
    } catch (error) {
      log.error(`Failed to switch to application '${appName}':`, error);
      return false;
    }
  }

  async openApplication(appName: string): Promise<boolean> {
    try {
      log.info(`Opening application: ${appName}`);
      const result = await this.callSwiftFunction<boolean>("openApplication", [appName]);
      log.info(`Successfully opened ${appName}: ${result}`);
      return true;
    } catch (error) {
      log.error(`Failed to open application '${appName}':`, error);
      return false;
    }
  }

  async runTerminalCommand(command: string, undoCommand: string): Promise<string> {
    try {
      log.info(`Running terminal command: ${command}`);
      log.info(`Undo command: ${undoCommand}`);
      const result = await this.callSwiftFunction<string>("runTerminalCommand", [command]);
      log.info(`Terminal command executed successfully: ${result}`);
      return result;
    } catch (error) {
      log.error(`Failed to run terminal command '${command}':`, error);
      throw error;
    }
  }

  async osCalendarAddEvent(
    title: string,
    date: string,
    time: string,
    durationMinutes: number = 60
  ): Promise<OSCalendarAddEventResult> {
    const script = buildCalendarAddEventScript(title, date, time, durationMinutes);
    return this.runTerminalCommand(`osascript -e ${shellSingleQuote(script)}`, "");
  }

  async osCalendarListEvents(date: string): Promise<OSCalendarListEventsResult> {
    const script = buildCalendarListEventsScript(date);
    return this.runTerminalCommand(`osascript -e ${shellSingleQuote(script)}`, "");
  }

  async osRemindersAdd(title: string, dueDate?: string): Promise<OSRemindersAddResult> {
    const script = buildRemindersAddScript(title, dueDate);
    return this.runTerminalCommand(`osascript -e ${shellSingleQuote(script)}`, "");
  }

  async osRemindersList(): Promise<OSRemindersListResult> {
    const script = buildRemindersListScript();
    return this.runTerminalCommand(`osascript -e ${shellSingleQuote(script)}`, "");
  }

  async checkAccessibilityPermissions(): Promise<boolean> {
    try {
      log.info("Checking accessibility permissions");
      const result = await this.callSwiftFunction<boolean>("checkAccessibility");
      log.info(`Accessibility permissions: ${result}`);
      return !!result;
    } catch (error) {
      log.warn("Accessibility permissions not granted:", error);
      return false;
    }
  }

  async requestAccessibilityPermissions(): Promise<boolean> {
    try {
      log.info("Requesting accessibility permissions (prompt)");
      const result = await this.callSwiftFunction<boolean>("requestAccessibility");
      log.info(`Accessibility prompt result: ${result}`);
      return !!result;
    } catch (error) {
      log.warn("Accessibility permissions request failed:", error);
      return false;
    }
  }

  async getFrontmostAppInfo(): Promise<RunningAppInfo | null> {
    try {
      const jsonString = await this.callSwiftFunction<string>("getFrontmostAppInfo");
      const parsed = JSON.parse(jsonString || "{}");
      const info: RunningAppInfo = {
        appName: parsed.appName || "",
        windowTitle: parsed.windowTitle || "",
        appIcon: parsed.appIcon || "",
        textContent: parsed.textContent || "",
        browserUrl: parsed.browserUrl || undefined,
      };
      return info;
    } catch (error) {
      log.warn("Failed to get frontmost app info:", error);
      return null;
    }
  }

  async listRunningWindows(): Promise<RunningAppInfo[]> {
    try {
      const jsonString = await this.callSwiftFunction<string>("listRunningWindows");
      const list = (JSON.parse(jsonString || "[]") as RunningAppInfo[]) || [];
      return list.map((app) => ({
        appName: app.appName || "",
        windowTitle: app.windowTitle || "",
        appIcon: app.appIcon || "",
        textContent: app.textContent || "",
      }));
    } catch (error) {
      log.warn("Failed to list running windows:", error);
      return [];
    }
  }

  async getSelectedText(): Promise<string> {
    try {
      const text = await this.callSwiftFunction<string>("getSelectedText");
      return text || "";
    } catch (error) {
      log.warn("Failed to get selected text:", error);
      return "";
    }
  }

  async getClipboardText(): Promise<string> {
    try {
      const text = await this.callSwiftFunction<string>("getClipboardText");
      return text || "";
    } catch (error) {
      log.warn("Failed to get clipboard text:", error);
      return "";
    }
  }

  async checkScreenRecordingPermissions(): Promise<boolean> {
    try {
      log.info("Checking screen recording permissions");

      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 1, height: 1 }, // Minimal size for permission check
      });

      const hasPermissions = sources.length > 0;
      log.info(`Screen recording permissions: ${hasPermissions}`);
      return hasPermissions;
    } catch (error) {
      log.warn("Screen recording permissions not granted:", error);
      return false;
    }
  }

  // Click monitoring functionality
  async startClickMonitoring(): Promise<{
    success: boolean;
    process?: import("child_process").ChildProcessWithoutNullStreams;
  }> {
    try {
      // If already running, do not spawn another
      if (this.clickMonitorProcess && !this.clickMonitorProcess.killed) {
        log.info("[Click Monitor] Already running; skipping duplicate start");
        return { success: true, process: this.clickMonitorProcess };
      }

      log.info("Starting click monitoring");
      const { spawn } = require("child_process");
      const fs = require("fs");

      const swiftExecutable = this.getSwiftExecutablePath();
      log.info(`[Click Monitor] Executable path: ${swiftExecutable}`);

      const executableExists = fs.existsSync(swiftExecutable);
      log.info(`[Click Monitor] Executable exists: ${executableExists}`);
      if (!executableExists) {
        throw new Error(`Swift executable not found at: ${swiftExecutable}`);
      }

      const proc = spawn(swiftExecutable, ["startClickMonitoring"], {
        stdio: ["ignore", "pipe", "pipe"],
      });
      this.clickMonitorProcess = proc;

      proc.on("exit", (code: number | null, signal: NodeJS.Signals | null) => {
        log.info(`[Click Monitor] Process exited code=${code} signal=${signal}`);
        this.clickMonitorProcess = null;
      });
      proc.on("error", (err: Error) => {
        log.error("[Click Monitor] Process error:", err);
      });

      log.info(`[Click Monitor] Process started with PID: ${proc.pid}`);
      return { success: true, process: proc };
    } catch (error) {
      log.error("Failed to start click monitoring:", error);
      return { success: false };
    }
  }

  async stopClickMonitoring(): Promise<boolean> {
    try {
      log.info("Stopping click monitoring");

      // Best-effort: ask the helper to stop internal monitoring
      try {
        await this.callSwiftFunction<boolean>("stopClickMonitoring");
      } catch (e) {
        log.warn("[Click Monitor] stopClickMonitoring helper call failed:", e);
      }

      // If we have a live spawned process, terminate it
      if (this.clickMonitorProcess) {
        const proc = this.clickMonitorProcess;
        this.clickMonitorProcess = null;
        try {
          if (!proc.killed) {
            proc.kill("SIGTERM");
          }
        } catch {}

        // Fallback to SIGKILL if it doesn't die quickly
        setTimeout(() => {
          try {
            if (!proc.killed) proc.kill("SIGKILL");
          } catch {}
        }, 500);
      }

      log.info("Click monitoring stop requested");
      return true;
    } catch (error) {
      log.error("Failed to stop click monitoring:", error);
      return false;
    }
  }
}
