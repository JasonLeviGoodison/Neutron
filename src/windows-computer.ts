import { Computer, OS, ScreenDimensions } from "./computer";
import {
  OSCalendarAddEventResult,
  OSCalendarListEventsResult,
  OSRemindersAddResult,
  OSRemindersListResult,
} from "./types/integrations";
import { screen, desktopCapturer, nativeImage } from "electron";
import { getCurrentScreenId } from "../node-src/WindowService";
import * as robot from "robotjs";
import log from "electron-log";
import { AIProvider, MouseButton, RunningAppInfo } from "./requests/types";
import { exec, execFile } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile as any);

export class WindowsComputer extends Computer {
  private screenWidth: number;
  private screenHeight: number;

  constructor() {
    super();
    const primaryDisplay = screen.getPrimaryDisplay();
    this.screenWidth = primaryDisplay.size.width;
    this.screenHeight = primaryDisplay.size.height;

    // Configure robotjs
    robot.setMouseDelay(10);
    robot.setKeyboardDelay(10);

    log.info(`Windows Computer initialized - Screen: ${this.screenWidth}x${this.screenHeight}`);
  }

  public terminateAllSubProcesses(): void {
    // No sub-processes to terminate on Windows
  }

  async screenshot(): Promise<string> {
    try {
      await window.electronAPI?.prepareForScreenshotCapture?.();
      const currentId = getCurrentScreenId();
      const displays = screen.getAllDisplays();
      const targetDisplay = displays.find((d) => d.id === currentId) || screen.getPrimaryDisplay();

      this.screenWidth = targetDisplay.size.width;
      this.screenHeight = targetDisplay.size.height;

      // Calculate thumbnail size with intelligent downsampling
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

      const pngData = image.toPNG().toString("base64");
      const sizeInMB = this.calculateImageSize(pngData);
      log.info(
        `[Screenshot] Captured ${thumbnailWidth}x${thumbnailHeight} (~${sizeInMB.toFixed(2)}MB)`
      );

      return pngData;
    } catch (fallbackError) {
      log.error("Screenshot failed:", fallbackError);
      const dummyImage = nativeImage.createEmpty();
      return dummyImage.toPNG().toString("base64");
    } finally {
      try {
        await window.electronAPI?.restoreAfterScreenshotCapture?.();
      } catch {}
    }
  }

  async listRunningWindows(): Promise<RunningAppInfo[]> {
    return [];
  }

  async click(x: number, y: number, button: MouseButton = "left"): Promise<void> {
    await this.animateMouseTo(x, y);
    await this.wait(100);
    console.log("clicking ...", button);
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

      let accumulatedX = 0;
      let accumulatedY = 0;

      for (let i = 1; i <= steps; i++) {
        const progress = i / steps;
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        const targetX = totalScrollX * easedProgress;
        const targetY = totalScrollY * easedProgress;

        const incrementX = Math.round(targetX - accumulatedX);
        const incrementY = Math.round(targetY - accumulatedY);

        accumulatedX += incrementX;
        accumulatedY += incrementY;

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
      robot.scrollMouse(totalScrollX, totalScrollY);
    }
  }

  async type(text: string): Promise<void> {
    log.info(`[Type] About to type: "${text}"`);

    try {
      robot.keyToggle("control", "up");
      robot.keyToggle("alt", "up");
      robot.keyToggle("shift", "up");
      robot.keyToggle("meta", "up");
      log.info(`[Type] Released any stuck modifier keys`);
    } catch (error) {
      log.warn(`[Type] Warning: Could not release modifier keys:`, error);
    }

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

      const convertedKeys = keys.map((key) => {
        const keyLower = key.toLowerCase();
        switch (keyLower) {
          case "cmd":
          case "command":
            return "meta";
          case "ctrl":
          case "control":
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
            return key.toLowerCase();
        }
      });

      log.info(`[Keypress] Converted keys: ${JSON.stringify(convertedKeys)}`);

      if (convertedKeys.length === 1) {
        log.info(`[Keypress] Single key tap: ${convertedKeys[0]}`);
        robot.keyTap(convertedKeys[0]);
      } else {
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
      throw error;
    }
  }

  async move(x: number, y: number): Promise<void> {
    try {
      await this.animateMouseTo(x, y);
    } catch (error) {
      log.error(`Move failed to (${x}, ${y}):`, error);
    }
  }

  private async animateMouseTo(targetX: number, targetY: number): Promise<void> {
    try {
      const currentPos = robot.getMousePos();
      const startX = currentPos.x;
      const startY = currentPos.y;

      const deltaX = targetX - startX;
      const deltaY = targetY - startY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      if (distance < 5) {
        robot.moveMouse(targetX, targetY);
        return;
      }

      const animationDuration = Math.min(Math.max(distance * 2, 200), 800);
      const steps = Math.min(Math.max(Math.floor(distance / 8), 10), 40);
      const stepDelay = animationDuration / steps;

      log.info(
        `[Mouse Animation] Moving from (${startX}, ${startY}) to (${targetX}, ${targetY}) in ${steps} steps over ${animationDuration}ms`
      );

      for (let i = 1; i <= steps; i++) {
        const progress = i / steps;
        const easedProgress = 1 - Math.pow(1 - progress, 3);

        const currentX = Math.round(startX + deltaX * easedProgress);
        const currentY = Math.round(startY + deltaY * easedProgress);

        robot.moveMouse(currentX, currentY);

        if (i < steps) {
          await this.wait(stepDelay);
        }
      }

      robot.moveMouse(targetX, targetY);
    } catch (error) {
      log.error(`Mouse animation failed:`, error);
      robot.moveMouse(targetX, targetY);
    }
  }

  async drag(path: Array<{ x: number; y: number }>): Promise<void> {
    try {
      if (path.length === 0) return;

      const start = path[0];
      robot.moveMouse(start.x, start.y);

      robot.mouseToggle("down");

      for (let i = 1; i < path.length; i++) {
        robot.moveMouse(path[i].x, path[i].y);
        await this.wait(50);
      }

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
    return "windows";
  }

  getCurrentUrl(): string {
    return "system://windows-desktop";
  }

  async getActiveApplication(): Promise<string> {
    try {
      const info = await this.getFrontmostAppInfo();
      const appName = (info?.appName || "").trim();
      log.info(`[ActiveApp] app=${appName || "Unknown"}`);
      return appName || "Unknown";
    } catch (error) {
      log.error("Failed to get active application:", error);
      return "Unknown";
    }
  }

  async switchToApplication(appName: string): Promise<boolean> {
    try {
      log.info(`Switching to application: ${appName}`);
      // Use PowerShell to bring window to front
      const command = `powershell "Get-Process -Name '${appName}' | ForEach-Object { $_.MainWindowHandle } | ForEach-Object { [Microsoft.VisualBasic.Interaction]::AppActivate($_) }"`;
      await execAsync(command);
      log.info(`Successfully switched to ${appName}`);
      return true;
    } catch (error) {
      log.error(`Failed to switch to application '${appName}':`, error);
      return false;
    }
  }

  async openApplication(appName: string): Promise<boolean> {
    try {
      log.info(`Opening application: ${appName}`);
      await execAsync(`start "" "${appName}"`);
      log.info(`Successfully opened ${appName}`);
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
      const { stdout } = await execAsync(command);
      log.info(`Terminal command executed successfully: ${stdout}`);
      return stdout;
    } catch (error) {
      log.error(`Failed to run terminal command '${command}':`, error);
      throw error;
    }
  }

  private async runPowerShell(script: string): Promise<string> {
    const encoded = Buffer.from(script, "utf16le").toString("base64");
    const { stdout } = await execAsync(
      `powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${encoded}`
    );
    return (stdout || "").toString();
  }

  async checkAccessibilityPermissions(): Promise<boolean> {
    // Windows doesn't require explicit accessibility permissions like macOS
    return true;
  }

  async requestAccessibilityPermissions(): Promise<boolean> {
    // No prompt on Windows; assume allowed
    return true;
  }

  async getFrontmostAppInfo(): Promise<RunningAppInfo | null> {
    try {
      // Prefer native helper if available to avoid ApplicationFrameHost
      try {
        const path = require("path");
        const fs = require("fs");

        // Try packaged path first (using process.resourcesPath)
        const packagedHelperPath = path.join(
          process.resourcesPath || process.cwd(),
          "subprocess",
          "ForegroundAppInfo",
          "ForegroundAppInfo.exe"
        );

        let helperPath = packagedHelperPath;

        // If packaged version doesn't exist, try development paths
        if (!fs.existsSync(packagedHelperPath)) {
          const devPaths = [
            // Prebuilt helper in subprocess/ForegroundAppInfo
            path.join(process.cwd(), "subprocess", "ForegroundAppInfo", "ForegroundAppInfo.exe"),
            // Development build output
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
            // Published single-file output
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

          helperPath = devPaths.find((p) => fs.existsSync(p)) || "";
        }

        if (helperPath && fs.existsSync(helperPath)) {
          log.info(`[FrontmostApp] Using native helper at ${helperPath}`);
          const exeName = (path.basename(process.execPath) || "electron")
            .replace(/\.exe$/i, "")
            .toLowerCase();
          const pid = process.pid;
          const skipList: string[] = Array.from(new Set(["electron", exeName]));
          const args: string[] = [
            "--skip-pid",
            String(pid),
            ...skipList.flatMap((name) => ["--skip", name]),
          ];
          log.info(`[FrontmostApp][native] skipPid=${pid} skipList=${JSON.stringify(skipList)}`);
          const { stdout, stderr } = await execFileAsync(helperPath, args, {
            windowsHide: true,
            timeout: 2000,
          });
          if (stderr) {
            log.info(`[FrontmostApp][native] stderr: ${stderr.toString()}`);
          }
          const parsed = JSON.parse(stdout.toString());
          log.info(
            `[FrontmostApp][native] source=${parsed.source || "unknown"} app=${
              parsed.appName
            } title=${parsed.windowTitle}`
          );
          if (parsed.candidates) {
            log.info(`[FrontmostApp][native] candidates=${JSON.stringify(parsed.candidates)}`);
          }
          const info: RunningAppInfo = {
            appName: parsed.appName || "",
            windowTitle: parsed.windowTitle || "",
            appIcon: parsed.appIcon || "",
            textContent: parsed.textContent || "",
          };
          return info;
        }
        log.warn(
          `[FrontmostApp] Native helper not found at any of the expected paths. Packaged: ${packagedHelperPath}`
        );
        return null;
      } catch (innerErr) {
        log.warn("[FrontmostApp] Native helper failed; skipping fallback:", innerErr);
        return null;
      }
      // No fallback permitted by request
      log.warn("[FrontmostApp] No native helper available; returning null");
      return null;
    } catch (error) {
      log.error("Failed to get frontmost app info on Windows:", error);
      return null;
    }
  }

  async checkScreenRecordingPermissions(): Promise<boolean> {
    try {
      log.info("Checking screen recording permissions");

      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 1, height: 1 },
      });

      const hasPermissions = sources.length > 0;
      log.info(`Screen recording permissions: ${hasPermissions}`);
      return hasPermissions;
    } catch (error) {
      log.warn("Screen recording permissions not granted:", error);
      return false;
    }
  }

  async startClickMonitoring(): Promise<{ success: boolean; process?: any }> {
    try {
      log.info("Starting click monitoring on Windows");
      const { spawn } = require("child_process");
      const path = require("path");
      const fs = require("fs");

      // Get the PowerShell script path
      const scriptPath = path.join(
        process.resourcesPath || process.cwd(),
        "subprocess",
        "windows_clickmonitor.ps1"
      );
      log.info(`[Click Monitor] Script path: ${scriptPath}`);

      // Check if script exists
      const scriptExists = fs.existsSync(scriptPath);
      log.info(`[Click Monitor] Script exists: ${scriptExists}`);

      if (!scriptExists) {
        // Try alternative path for development
        const devPath = path.join(process.cwd(), "subprocess", "windows_clickmonitor.ps1");
        if (fs.existsSync(devPath)) {
          log.info(`[Click Monitor] Using development path: ${devPath}`);
          const clickMonitorProcess = spawn(
            "powershell.exe",
            ["-ExecutionPolicy", "Bypass", "-File", devPath, "startClickMonitoring"],
            {
              stdio: ["pipe", "pipe", "pipe"],
            }
          );

          log.info(`[Click Monitor] Process started with PID: ${clickMonitorProcess.pid}`);
          return { success: true, process: clickMonitorProcess };
        }
        throw new Error(`PowerShell script not found at: ${scriptPath}`);
      }

      // Spawn the click monitoring process
      const clickMonitorProcess = spawn(
        "powershell.exe",
        ["-ExecutionPolicy", "Bypass", "-File", scriptPath, "startClickMonitoring"],
        {
          stdio: ["pipe", "pipe", "pipe"],
        }
      );

      log.info(`[Click Monitor] Process started with PID: ${clickMonitorProcess.pid}`);

      return { success: true, process: clickMonitorProcess };
    } catch (error) {
      log.error("Failed to start click monitoring:", error);
      return { success: false };
    }
  }

  async stopClickMonitoring(): Promise<boolean> {
    try {
      log.info("Stopping click monitoring on Windows");
      // The stop will be handled by the IPC handler sending "stop" to the process stdin
      // This method just returns true as the actual stopping is managed by the process
      return true;
    } catch (error) {
      log.error("Failed to stop click monitoring:", error);
      return false;
    }
  }

  async getSelectedText(): Promise<string> {
    try {
      // Fallback approach: simulate Ctrl+C and read clipboard would be intrusive.
      // For now, return empty string or implement UIA TextPattern in future.
      return "";
    } catch (error) {
      log.warn("Failed to get selected text on Windows:", error);
      return "";
    }
  }

  async getClipboardText(): Promise<string> {
    try {
      const { clipboard } = require("electron");
      return clipboard.readText() || "";
    } catch (error) {
      log.warn("Failed to get clipboard text on Windows:", error);
      return "";
    }
  }

  // No-op implementations for mac-only integrations
  async osCalendarAddEvent(
    title: string,
    date: string,
    time: string,
    durationMinutes: number = 60
  ): Promise<OSCalendarAddEventResult> {
    const ps = `
$ErrorActionPreference = 'Stop'
$Title = @'
${title || ""}
'@
$DateStr = '${date || ""}'
$TimeStr = '${time || ""}'
if ([string]::IsNullOrWhiteSpace($DateStr) -or [string]::IsNullOrWhiteSpace($TimeStr)) {
  throw 'date and time are required'
}
$Start = [datetime]::ParseExact("$DateStr $TimeStr", 'yyyy-MM-dd HH:mm', $null)
$End = $Start.AddMinutes(${Number.isFinite(durationMinutes) ? durationMinutes : 60})
$Outlook = New-Object -ComObject Outlook.Application
$Appt = $Outlook.CreateItem(1)
$Appt.Subject = $Title
$Appt.Start = $Start
$Appt.End = $End
$Appt.ReminderSet = $true
$Appt.ReminderMinutesBeforeStart = 15
$Appt.Save() | Out-Null
Write-Output ("Created|{0}|{1}|{2}" -f $Appt.Subject, $Appt.Start.ToString('s'), $Appt.End.ToString('s'))
`.trim();
    const out = await this.runPowerShell(ps);
    return out.trim();
  }
  async osCalendarListEvents(date: string): Promise<OSCalendarListEventsResult> {
    const ps = `
$ErrorActionPreference = 'Stop'
$DateStr = '${date || ""}'
if ([string]::IsNullOrWhiteSpace($DateStr)) { throw 'date is required' }
$Start = [datetime]::ParseExact("$DateStr 00:00", 'yyyy-MM-dd HH:mm', $null)
$End = [datetime]::ParseExact("$DateStr 23:59", 'yyyy-MM-dd HH:mm', $null)
$Outlook = New-Object -ComObject Outlook.Application
$NS = $Outlook.GetNamespace('MAPI')
$Cal = $NS.GetDefaultFolder(9)
$items = $Cal.Items
$items.IncludeRecurrences = $true
$items.Sort('[Start]')
$lines = New-Object System.Collections.Generic.List[string]
foreach ($item in $items) {
  if ($null -eq $item) { continue }
  if ($item.Start -ge $Start -and $item.Start -le $End) {
    $lines.Add(("{0}|{1}|{2}" -f $item.Subject, $item.Start.ToString('s'), $item.End.ToString('s')))
  } elseif ($item.Start -gt $End) {
    break
  }
}
Write-Output ($lines -join [Environment]::NewLine)
`.trim();
    const out = await this.runPowerShell(ps);
    return out.trim();
  }
  async osRemindersAdd(title: string, dueDate?: string): Promise<OSRemindersAddResult> {
    const due = (dueDate || "").trim();
    const ps = `
$ErrorActionPreference = 'Stop'
$Title = @'
${title || ""}
'@
$HasDue = ${due ? "$true" : "$false"}
$DueStr = '${due}'
$Outlook = New-Object -ComObject Outlook.Application
$Task = $Outlook.CreateItem(3)
$Task.Subject = $Title
if ($HasDue) {
  $Task.DueDate = [datetime]::ParseExact($DueStr, 'yyyy-MM-dd', $null)
  $Task.ReminderSet = $true
  $Task.ReminderTime = ([datetime]::ParseExact("$DueStr 09:00", 'yyyy-MM-dd HH:mm', $null))
} else {
  $Task.ReminderSet = $false
}
$Task.Save() | Out-Null
Write-Output ("Created|{0}|{1}" -f $Task.Subject, ($Task.DueDate.ToString('s')))
`.trim();
    const out = await this.runPowerShell(ps);
    return out.trim();
  }
  async osRemindersList(): Promise<OSRemindersListResult> {
    const ps = `
$ErrorActionPreference = 'Stop'
$Outlook = New-Object -ComObject Outlook.Application
$NS = $Outlook.GetNamespace('MAPI')
$Tasks = $NS.GetDefaultFolder(13).Items
$lines = New-Object System.Collections.Generic.List[string]
foreach ($t in $Tasks) {
  if ($null -eq $t) { continue }
  if (-not $t.Complete) {
    $due = if ($t.DueDate) { $t.DueDate.ToString('s') } else { '' }
    $lines.Add(("{0}|{1}" -f $t.Subject, $due))
  }
}
Write-Output ($lines -join [Environment]::NewLine)
`.trim();
    const out = await this.runPowerShell(ps);
    return out.trim();
  }
}
