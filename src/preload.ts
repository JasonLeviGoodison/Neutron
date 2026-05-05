// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts

import { contextBridge, ipcRenderer } from "electron";
import type { HoldShortcut } from "./types/shortcuts";
import type { Profile, RunningAppInfo, AdditionalAppContext } from "./requests/types";
import type { ContextFile } from "./types/context";

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  // Computer control
  sendMessage: (
    message: string,
    screenshots?: string[],
    context?: { appContexts?: AdditionalAppContext[]; files?: ContextFile[] }
  ) => ipcRenderer.invoke("send-message", message, screenshots, context || {}),
  takeScreenshot: () => ipcRenderer.invoke("take-screenshot"),

  // Agent control
  startAgent: (options: any) => ipcRenderer.invoke("start-agent", options),
  stopAgent: () => ipcRenderer.invoke("stop-agent"),

  // Window controls
  minimizeWindow: () => ipcRenderer.invoke("minimize-window"),
  toggleMaximizeWindow: () => ipcRenderer.invoke("toggle-maximize-window"),
  closeWindow: () => ipcRenderer.invoke("close-window"),
  quitApp: () => ipcRenderer.invoke("quit-app"),
  moveToCursorDisplay: () => ipcRenderer.invoke("move-to-cursor-display"),
  hideWindowButtons: () => ipcRenderer.invoke("hide-window-buttons"),
  showWindowButtons: () => ipcRenderer.invoke("show-window-buttons"),
  getCurrentScreenId: () => ipcRenderer.invoke("get-current-screen-id"),

  // Click-through controls
  enableClickThrough: () => ipcRenderer.invoke("enable-click-through"),
  disableClickThrough: () => ipcRenderer.invoke("disable-click-through"),

  checkAccessibilityPermissions: () => ipcRenderer.invoke("check-accessibility-permissions"),
  checkScreenRecordingPermissions: () => ipcRenderer.invoke("check-screen-recording-permissions"),
  requestAccessibilityPermissions: () => ipcRenderer.invoke("request-accessibility-permissions"),
  prepareForSystemPrompt: () => ipcRenderer.invoke("ui:prepare-system-prompt"),
  restoreAfterSystemPrompt: () => ipcRenderer.invoke("ui:restore-system-prompt"),
  prepareForScreenshotCapture: () => ipcRenderer.invoke("screen-share:prepare"),
  restoreAfterScreenshotCapture: () => ipcRenderer.invoke("screen-share:restore"),
  setScreenShareHidden: (hidden: boolean) => ipcRenderer.invoke("screen-share:set-hidden", hidden),
  getFrontmostAppInfo: () => ipcRenderer.invoke("get-frontmost-app-info"),
  listRunningWindows: () => ipcRenderer.invoke("list-running-windows"),
  getSelectedText: () => ipcRenderer.invoke("get-selected-text"),
  isTextInputFocused: () => ipcRenderer.invoke("is-text-input-focused"),
  getClipboardText: () => ipcRenderer.invoke("get-clipboard-text"),

  // File search and dialogs
  searchFiles: (query: string, options?: any) =>
    ipcRenderer.invoke("files:search", query, options || {}),
  pickFiles: (options?: any) => ipcRenderer.invoke("files:pick", options || {}),

  // Terminal controls
  runTerminalCommand: (command: string, undoCommand: string) =>
    ipcRenderer.invoke("run-terminal-command", command, undoCommand),

  // Text insertion/typing and focusing
  typeText: (text: string) => ipcRenderer.invoke("computer-type-text", text),
  insertText: (text: string) => ipcRenderer.invoke("computer-insert-text", text),
  focusFrontmostApp: () => ipcRenderer.invoke("focus-frontmost-app"),
  focusWindow: () => ipcRenderer.invoke("focus-window"),
  keypress: (keys: string[]) => ipcRenderer.invoke("computer-keypress", keys),

  // Conversation controls
  clearConversation: () => ipcRenderer.invoke("clear-conversation"),

  // Updater
  onUpdateDownloaded: (callback: (info: { version?: string }) => void) => {
    const listener = (_event: any, info: { version?: string }) => {
      if (callback) callback(info || {});
    };
    ipcRenderer.on("update-downloaded", listener);
    return () => ipcRenderer.removeListener("update-downloaded", listener);
  },
  restartToUpdate: () => ipcRenderer.invoke("updater:restart"),

  // Keyboard shortcut controls
  registerKeyboardShortcut: (accelerator: string, action: string) =>
    ipcRenderer.invoke("register-keyboard-shortcut", accelerator, action),
  unregisterKeyboardShortcut: (accelerator: string) =>
    ipcRenderer.invoke("unregister-keyboard-shortcut", accelerator),
  unregisterAllShortcuts: () => ipcRenderer.invoke("unregister-all-shortcuts"),
  registerHoldShortcut: (accelerator: string, action: string) =>
    ipcRenderer.invoke("register-hold-shortcut", accelerator, action),
  unregisterHoldShortcut: (accelerator: string) =>
    ipcRenderer.invoke("unregister-hold-shortcut", accelerator),

  // Shortcut config (mac)
  initKeyboardShortcuts: () => ipcRenderer.invoke("init-keyboard-shortcuts"),
  getShortcuts: () => ipcRenderer.invoke("shortcuts:get"),
  setShortcuts: (shortcuts: HoldShortcut[]) => ipcRenderer.invoke("shortcuts:set", shortcuts),

  // Event listeners
  onAgentMessage: (callback: (message: any) => void) => {
    ipcRenderer.on("agent-message", (_event, message) => {
      if (message) callback(message);
    });
  },
  onAgentError: (callback: (error: string) => void) => {
    ipcRenderer.on("agent-error", (_event, error) => {
      if (error) callback(error);
    });
  },
  onAgentCompleted: (callback: () => void) => {
    ipcRenderer.on("agent-completed", (_event) => {
      callback();
    });
  },
  // Streaming content events
  onAgentContentStart: (callback: () => void) => {
    ipcRenderer.on("agent-content-start", (_event) => {
      callback();
    });
  },
  onAgentContentChunk: (callback: (content: string) => void) => {
    ipcRenderer.on("agent-content-chunk", (_event, content) => {
      if (content) callback(content);
    });
  },
  onAgentContentComplete: (callback: (fullContent: string) => void) => {
    ipcRenderer.on("agent-content-complete", (_event, fullContent) => {
      if (fullContent) callback(fullContent);
    });
  },
  onScreenshot: (callback: (screenshot: string) => void) => {
    ipcRenderer.on("screenshot", (_event, screenshot) => {
      if (screenshot) callback(screenshot);
    });
  },
  onKeyboardShortcut: (callback: (action: string) => void) => {
    ipcRenderer.on("keyboard-shortcut", (_event, action) => {
      if (action) callback(action);
    });
  },
  onKeyboardShortcutHold: (callback: (data: { action: string; state: string }) => void) => {
    const listener = (_event: any, data: { action: string; state: string }) => {
      if (data) callback(data);
    };
    ipcRenderer.on("keyboard-shortcut-hold", listener);
    return () => ipcRenderer.removeListener("keyboard-shortcut-hold", listener);
  },
  removeKeyboardShortcutListeners: () => {
    ipcRenderer.removeAllListeners("keyboard-shortcut");
  },
  onClickEvent: (callback: (clickEvent: any) => void) => {
    ipcRenderer.on("click-event", (_event, clickEvent) => {
      if (clickEvent) callback(clickEvent);
    });
  },
  onHideSidebar: (callback: () => void) => {
    const listener = (_event: any) => {
      callback();
    };
    ipcRenderer.on("hide-sidebar", listener);
    return () => ipcRenderer.removeListener("hide-sidebar", listener);
  },
  onShowSidebar: (callback: () => void) => {
    const listener = (_event: any) => {
      callback();
    };
    ipcRenderer.on("show-sidebar", listener);
    return () => ipcRenderer.removeListener("show-sidebar", listener);
  },

  // Screen change listener (display under cursor changed)
  onScreenChange: (callback: (screenId: number) => void) => {
    const listener = (_event: any, screenId: number) => {
      if (typeof screenId === "number") callback(screenId);
    };
    ipcRenderer.on("screen-change", listener);
    return () => ipcRenderer.removeListener("screen-change", listener);
  },

  // Specific cleanup for click events
  removeClickEventListeners: () => {
    ipcRenderer.removeAllListeners("click-event");
  },

  // Remove listeners EXCEPT KEYBOARD ONES
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners("agent-message");
    ipcRenderer.removeAllListeners("agent-error");
    ipcRenderer.removeAllListeners("agent-completed");
    ipcRenderer.removeAllListeners("agent-content-start");
    ipcRenderer.removeAllListeners("agent-content-chunk");
    ipcRenderer.removeAllListeners("agent-content-complete");
    ipcRenderer.removeAllListeners("screenshot");
    ipcRenderer.removeAllListeners("click-event");
    ipcRenderer.removeAllListeners("hide-sidebar");
    ipcRenderer.removeAllListeners("show-sidebar");
    //ipcRenderer.removeAllListeners("keyboard-shortcut");
  },

  // Screen recording
  getScreenSources: () => ipcRenderer.invoke("get-screen-sources"),

  // Click monitoring
  startClickMonitoring: () => ipcRenderer.invoke("start-click-monitoring"),
  stopClickMonitoring: () => ipcRenderer.invoke("stop-click-monitoring"),

  // External links
  openExternal: (url: string) => ipcRenderer.invoke("open-external", url),
  showItemInFolder: (filePath: string) => ipcRenderer.invoke("show-item-in-folder", filePath),

  // Permissions window
  openPermissionsWindow: () => ipcRenderer.invoke("open-permissions-window"),
  closePermissionsWindow: () => ipcRenderer.invoke("close-permissions-window"),
  permissionsStepComplete: () => ipcRenderer.invoke("permissions:step-complete"),

  // Onboarding
  isOnboardingComplete: () => ipcRenderer.invoke("onboarding:is-complete"),
  getOnboardingProfile: () => ipcRenderer.invoke("onboarding:get-profile"),
  saveOnboardingProfile: (profile: any) => ipcRenderer.invoke("onboarding:save-profile", profile),
  markOnboardingComplete: () => ipcRenderer.invoke("onboarding:mark-complete"),

  // Platform info
  getPlatformInfo: () => ipcRenderer.invoke("platform:get-info"),

  // Windows admin check (temporarily commented out)
  // isWindowsAdmin: () => ipcRenderer.invoke("windows:is-admin"),

  // Auth
  getToken: () => ipcRenderer.invoke("auth:get-token"),
  refreshTokens: () => ipcRenderer.invoke("auth:refresh-tokens"),
  getProfile: () => ipcRenderer.invoke("auth:get-profile"),
  logOut: () => ipcRenderer.invoke("auth:log-out"),

  // Internal settings
  getInternalSetting: (key: string) => ipcRenderer.invoke("internal:get-setting", key),
  setInternalSetting: (key: string, value: any) =>
    ipcRenderer.invoke("internal:set-setting", key, value),

  // API keys
  getApiKey: (provider: string) => ipcRenderer.invoke("api:get-key", provider),
  setApiKey: (provider: string, key: string) => ipcRenderer.invoke("api:set-key", provider, key),
});

// TypeScript interface for the exposed API
declare global {
  interface Window {
    electronAPI: {
      sendMessage: (
        message: string,
        screenshots?: string[],
        context?: { appContexts?: AdditionalAppContext[]; files?: ContextFile[] }
      ) => Promise<any>;
      takeScreenshot: () => Promise<string>;
      startAgent: (options: any) => Promise<void>;
      stopAgent: () => Promise<void>;
      minimizeWindow: () => Promise<void>;
      toggleMaximizeWindow: () => Promise<void>;
      closeWindow: () => Promise<void>;
      quitApp: () => Promise<void>;
      hideWindowButtons: () => Promise<void>;
      showWindowButtons: () => Promise<void>;
      getCurrentScreenId: () => Promise<number>;
      enableClickThrough: () => Promise<void>;
      disableClickThrough: () => Promise<void>;
      checkAccessibilityPermissions: () => Promise<boolean>;
      checkScreenRecordingPermissions: () => Promise<boolean>;
      requestAccessibilityPermissions: () => Promise<boolean>;
      prepareForSystemPrompt: () => Promise<{ success: boolean; error?: string }>;
      restoreAfterSystemPrompt: () => Promise<{ success: boolean; error?: string }>;
      prepareForScreenshotCapture: () => Promise<{ success: boolean }>;
      restoreAfterScreenshotCapture: () => Promise<{ success: boolean }>;
      setScreenShareHidden: (hidden: boolean) => Promise<{ success: boolean }>;
      getFrontmostAppInfo: () => Promise<{
        success: boolean;
        info?: RunningAppInfo;
        error?: string;
      }>;
      listRunningWindows: () => Promise<{
        success: boolean;
        windows?: RunningAppInfo[];
        error?: string;
      }>;
      getSelectedText: () => Promise<{ success: boolean; text?: string; error?: string }>;
      getClipboardText: () => Promise<{ success: boolean; text?: string; error?: string }>;
      runTerminalCommand: (command: string) => Promise<string>;
      clearConversation: () => Promise<boolean>;
      registerKeyboardShortcut: (accelerator: string, action: string) => Promise<boolean>;
      unregisterKeyboardShortcut: (accelerator: string) => Promise<boolean>;
      unregisterAllShortcuts: () => Promise<boolean>;
      registerHoldShortcut?: (accelerator: string, action: string) => Promise<boolean>;
      unregisterHoldShortcut?: (accelerator: string) => Promise<boolean>;
      initKeyboardShortcuts: () => Promise<{ success: boolean; shortcuts?: any[]; error?: string }>;
      typeText: (text: string) => Promise<{ success: boolean; error?: string }>;
      insertText: (text: string) => Promise<{ success: boolean; error?: string }>;
      focusFrontmostApp: () => Promise<{ success: boolean; appName?: string; error?: string }>;
      focusWindow: () => Promise<{ success: boolean; error?: string }>;
      moveToCursorDisplay: () => Promise<{ success: boolean; error?: string }>;
      keypress: (keys: string[]) => Promise<{ success: boolean; error?: string }>;
      onAgentMessage: (callback: (message: any) => void) => void;
      onAgentError: (callback: (error: string) => void) => void;
      onAgentCompleted: (callback: () => void) => void;
      onAgentContentStream: (callback: (content: string) => void) => void;
      onScreenshot: (callback: (screenshot: string) => void) => void;
      onKeyboardShortcut: (callback: (action: string) => void) => void;
      onKeyboardShortcutHold?: (
        callback: (data: { action: string; state: string }) => void
      ) => () => void;
      removeKeyboardShortcutListeners: () => void;
      removeAllListeners: () => void;
      getScreenSources: () => Promise<{ id: string; name: string; thumbnail: string }[]>;
      startClickMonitoring: () => Promise<{ success: boolean; error?: string }>;
      stopClickMonitoring: () => Promise<{ success: boolean; error?: string }>;
      onClickEvent: (callback: (clickEvent: any) => void) => void;
      onHideSidebar: (callback: () => void) => () => void;
      onShowSidebar: (callback: () => void) => () => void;
      onScreenChange: (callback: (screenId: number) => void) => () => void;
      removeClickEventListeners: () => void;
      openExternal: (url: string) => Promise<void>;
      showItemInFolder: (filePath: string) => Promise<void>;

      openPermissionsWindow: () => Promise<{ success: boolean; error?: string }>;
      closePermissionsWindow: () => Promise<{ success: boolean; error?: string }>;
      permissionsStepComplete: () => Promise<{ success: boolean; error?: string }>;

      notAlwaysOnTop: () => Promise<void>;

      // Onboarding
      isOnboardingComplete: () => Promise<{
        success: boolean;
        completed?: boolean;
        error?: string;
      }>;
      getOnboardingProfile: () => Promise<{ success: boolean; profile?: any; error?: string }>;
      saveOnboardingProfile: (profile: any) => Promise<{ success: boolean; error?: string }>;
      markOnboardingComplete: () => Promise<{ success: boolean; error?: string }>;

      // Platform info
      getPlatformInfo: () => Promise<{
        success: boolean;
        platform?: string;
        isWindows?: boolean;
        isPackaged?: boolean;
        version?: string;
        error?: string;
      }>;

      // Windows admin check
      // isWindowsAdmin: () => Promise<{ success: boolean; isAdmin?: boolean; error?: string }>;

      getToken: () => Promise<string>;
      refreshTokens: () => Promise<{ success: boolean; token?: string; error?: string }>;
      getProfile: () => Promise<Profile>;
      logOut: () => Promise<void>;

      // Streaming content events
      onAgentContentStart: (callback: () => void) => void;
      onAgentContentChunk: (callback: (content: string) => void) => void;
      onAgentContentComplete: (callback: (fullContent: string) => void) => void;

      // Semantic indexing removed
      getInternalSetting: (
        key: string
      ) => Promise<{ success: boolean; value?: any; error?: string }>;
      setInternalSetting: (
        key: string,
        value: any
      ) => Promise<{ success: boolean; error?: string }>;

      // Updater
      onUpdateDownloaded: (callback: (info: { version?: string }) => void) => () => void;
      restartToUpdate: () => Promise<{ success: boolean; error?: string }>;
      searchFiles: (
        query: string,
        options?: any
      ) => Promise<{
        success: boolean;
        results?: { path: string; name: string }[];
        error?: string;
      }>;
      pickFiles: (
        options?: any
      ) => Promise<{ success: boolean; files?: { path: string; name: string }[]; error?: string }>;

      getShortcuts: () => Promise<{
        success: boolean;
        shortcuts?: HoldShortcut[] | null;
        error?: string;
      }>;
      setShortcuts: (shortcuts: HoldShortcut[]) => Promise<{ success: boolean; error?: string }>;

      // API keys
      getApiKey: (provider: string) => Promise<{ success: boolean; value?: string; error?: string }>;
      setApiKey: (provider: string, key: string) => Promise<{ success: boolean; error?: string }>;
    };
  }
}
