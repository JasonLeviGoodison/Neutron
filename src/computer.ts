import { AIProvider, RunningAppInfo } from "./requests/types";
import {
  OSCalendarAddEventResult,
  OSCalendarListEventsResult,
  OSRemindersAddResult,
  OSRemindersListResult,
} from "./types/integrations";
import { calculateDownsampledSize, approximateBase64BinarySizeMB } from "./utils/image";

export interface ComputerAction {
  type: string;
  [key: string]: any;
}

export interface ScreenDimensions {
  width: number;
  height: number;
}

export type OS = "windows" | "mac" | "linux";

export abstract class Computer {
  abstract screenshot(): Promise<string>;
  abstract click(x: number, y: number, button?: string): Promise<void>;
  abstract doubleClick(x: number, y: number): Promise<void>;
  abstract scroll(
    x: number,
    y: number,
    scrollX: number,
    scrollY: number,
    provider: AIProvider
  ): Promise<void>;
  abstract type(text: string): Promise<void>;
  abstract keypress(keys: string[]): Promise<void>;
  abstract move(x: number, y: number): Promise<void>;
  abstract drag(path: Array<{ x: number; y: number }>): Promise<void>;
  abstract wait(ms: number): Promise<void>;
  abstract getDimensions(): ScreenDimensions;
  abstract getEnvironment(): OS;
  abstract getCurrentUrl(): string;
  abstract getActiveApplication(): Promise<string>;
  abstract runTerminalCommand(command: string, undoCommand: string): Promise<string>;
  abstract checkAccessibilityPermissions(): Promise<boolean>;
  abstract requestAccessibilityPermissions(): Promise<boolean>;

  abstract startClickMonitoring(): Promise<{ success: boolean; process?: any }>;
  abstract stopClickMonitoring(): Promise<boolean>;

  abstract getFrontmostAppInfo(): Promise<RunningAppInfo | null>;
  abstract listRunningWindows(): Promise<RunningAppInfo[]>;
  abstract switchToApplication(appName: string): Promise<boolean>;

  abstract getSelectedText(): Promise<string>;
  abstract getClipboardText(): Promise<string>;
  abstract terminateAllSubProcesses(): void;

  abstract osCalendarAddEvent(
    title: string,
    date: string,
    time: string,
    durationMinutes?: number
  ): Promise<OSCalendarAddEventResult>;
  abstract osCalendarListEvents(date: string): Promise<OSCalendarListEventsResult>;

  abstract osRemindersAdd(title: string, dueDate?: string): Promise<OSRemindersAddResult>;
  abstract osRemindersList(): Promise<OSRemindersListResult>;

  /**
   * Calculate optimal thumbnail size with intelligent downsampling
   * to keep screenshot file sizes reasonable (typically <2MB)
   * @param screenWidth - Original screen width
   * @param screenHeight - Original screen height
   * @param maxDimension - Maximum dimension to allow (default: 1920px)
   * @returns Tuple of [thumbnailWidth, thumbnailHeight]
   */
  protected calculateThumbnailSize(
    screenWidth: number,
    screenHeight: number,
    maxDimension: number = 1920
  ): [number, number] {
    return calculateDownsampledSize(screenWidth, screenHeight, maxDimension);
  }

  /**
   * Calculate approximate file size of a base64-encoded PNG
   * @param base64Data - Base64-encoded image data
   * @returns Size in megabytes
   */
  protected calculateImageSize(base64Data: string): number {
    return approximateBase64BinarySizeMB(base64Data);
  }
}
