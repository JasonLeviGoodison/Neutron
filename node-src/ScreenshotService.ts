// TODO leaving ring buffer stuff in here if we ever need it

import log from "electron-log";
import { MacOSComputer } from "../src/macos-computer";
import { WindowsComputer } from "../src/windows-computer";

type ScreenshotBufferOptions = {
  maxItems?: number;
  intervalMs?: number;
};

const BUFFER_SIZE = 1;

class ScreenshotRingBufferService {
  private buffer: string[] = [];
  private maxItems: number = BUFFER_SIZE;
  private intervalMs: number = 1000;
  private timer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;
  private computer: MacOSComputer | WindowsComputer | null = null;

  start(options?: ScreenshotBufferOptions) {
    if (this.isRunning) return;
    this.maxItems = options?.maxItems ?? this.maxItems;
    this.intervalMs = options?.intervalMs ?? this.intervalMs;

    if (!this.computer) {
      this.computer = process.platform === "win32" ? new WindowsComputer() : new MacOSComputer();
    }

    this.isRunning = true;
    // Kick off immediately, then on interval
    this.captureOnce().catch((e) => log.warn("Screenshot capture failed (initial)", e));
    this.timer = setInterval(() => {
      this.captureOnce().catch((e) => log.warn("Screenshot capture failed", e));
    }, this.intervalMs);

    log.info(
      `📸 ScreenshotRingBufferService started (interval ${this.intervalMs}ms, max ${this.maxItems})`
    );
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.isRunning = false;
    log.info("📸 ScreenshotRingBufferService stopped");
  }

  isActive() {
    return this.isRunning;
  }

  getRecent(): string[] {
    return [...this.buffer];
  }

  private async captureOnce() {
    try {
      if (!this.computer) return;
      const base64 = await this.computer.screenshot();
      if (base64) {
        const dataUrl = `data:image/png;base64,${base64}`;
        this.buffer.push(dataUrl);
        if (this.buffer.length > this.maxItems) {
          this.buffer.splice(0, this.buffer.length - this.maxItems);
        }
      }
    } catch (e) {
      log.warn("📸 captureOnce error", e);
    }
  }
}

const screenshotRingBuffer = new ScreenshotRingBufferService();
export default screenshotRingBuffer;
