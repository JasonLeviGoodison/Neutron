import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useRef,
  useCallback,
} from "react";
import { useVoiceRecordingContext } from "./VoiceRecordingContext";
import { useRunningApps } from "./RunningAppContext";
import { useApp } from "./AppContext";
import { usePostHog } from "../lib/analytics";
import { resolveVoiceMode } from "./keyboardHelpers";
import {
  loadGlobalShortcuts,
  registerGlobalShortcuts,
  unregisterGlobalShortcuts,
} from "../lib/shortcuts";

export interface KeyboardContextType {
  toggleSidebar: () => void;
  registerNewChatHandler: (handler: () => void) => void;
  registerSendMessageHandler: (handler: () => void) => void;
  registerScreenshotHandler: (handler: () => void) => void;
  registerSolveHandler: (handler: () => void) => void;
}

const KeyboardContext = createContext<KeyboardContextType | undefined>(undefined);

export const useKeyboard = () => {
  const context = useContext(KeyboardContext);
  if (context === undefined) {
    throw new Error("useKeyboard must be used within a KeyboardProvider");
  }
  return context;
};

interface KeyboardProviderProps {
  children: ReactNode;
}

const HOLD_LENGTH = 150;

export const KeyboardProvider: React.FC<KeyboardProviderProps> = ({ children }) => {
  const { isSidebarVisible, setSidebarVisible, isWindows } = useApp();
  const posthog = usePostHog();
  const newChatHandlerRef = useRef<(() => void) | null>(null);
  const sendMessageHandlerRef = useRef<(() => void) | null>(null);
  const screenshotHandlerRef = useRef<(() => void) | null>(null);
  const solveHandlerRef = useRef<(() => void) | null>(null);

  const holdStartTimeRef = useRef<number | null>(null);
  const recordingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { startVoiceRecording, stopVoiceRecording, cancelRecording, isRecording, isTranscribing } =
    useVoiceRecordingContext();

  const isSidebarVisibleRef = useRef(isSidebarVisible);
  const isRecordingRef = useRef(isRecording);
  const isTranscribingRef = useRef(isTranscribing);
  const startVoiceRecordingRef = useRef(startVoiceRecording);
  const stopVoiceRecordingRef = useRef(stopVoiceRecording);
  const cancelRecordingRef = useRef(cancelRecording);

  useEffect(() => {
    isSidebarVisibleRef.current = isSidebarVisible;
  }, [isSidebarVisible]);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    isTranscribingRef.current = isTranscribing;
  }, [isTranscribing]);

  useEffect(() => {
    startVoiceRecordingRef.current = startVoiceRecording;
    stopVoiceRecordingRef.current = stopVoiceRecording;
    cancelRecordingRef.current = cancelRecording;
  }, [startVoiceRecording, stopVoiceRecording, cancelRecording]);

  const toggleSidebar = useCallback(() => {
    posthog?.capture("toggle_sidebar", { via: "keyboard" });
    const newVisibility = !isSidebarVisibleRef.current;
    setSidebarVisible(newVisibility);

    if (newVisibility) {
      window.electronAPI.showWindowButtons();
      window.electronAPI.focusWindow();
    } else {
      window.electronAPI.hideWindowButtons();
      window.electronAPI.focusFrontmostApp();
    }
  }, [setSidebarVisible, posthog]);

  const registerNewChatHandler = (handler: () => void) => {
    newChatHandlerRef.current = handler;
  };

  const registerSendMessageHandler = (handler: () => void) => {
    sendMessageHandlerRef.current = handler;
  };

  const registerScreenshotHandler = (handler: () => void) => {
    screenshotHandlerRef.current = handler;
  };

  const registerSolveHandler = (handler: () => void) => {
    solveHandlerRef.current = handler;
  };

  const handleNewChat = useCallback(() => {
    posthog?.capture("new_chat_shortcut");
    if (newChatHandlerRef.current) {
      newChatHandlerRef.current();
    }
  }, [posthog]);

  const registeredMapRef = useRef<Record<string, string> | null>(null);

  useEffect(() => {
    async function initializeAllShortcuts() {
      try {
        const result = await window.electronAPI.initKeyboardShortcuts();
        if (!result || result.success === false) {
          console.warn("initKeyboardShortcuts did not report success; continuing");
        }
        const globalMap = await loadGlobalShortcuts(!!isWindows);
        if (registeredMapRef.current) {
          await unregisterGlobalShortcuts(registeredMapRef.current);
        }
        await registerGlobalShortcuts(globalMap);
        registeredMapRef.current = globalMap;
      } catch (err) {
        console.error("Failed to initialize shortcuts:", err);
      }
    }
    initializeAllShortcuts();

    window.electronAPI.removeKeyboardShortcutListeners?.();

    const offHoldShortcut = window.electronAPI.onKeyboardShortcutHold?.(
      (data: { action: string; state: string; focused?: boolean }) => {
        if (
          data.action === "toggle-sidebar-or-record" ||
          data.action === "voice-normal-hold" ||
          data.action === "voice-autoinsert-hold"
        ) {
          if (data.state === "keydown") {
            const isFirstHoldEvent = holdStartTimeRef.current === null;

            if (isFirstHoldEvent) {
              holdStartTimeRef.current = Date.now();
            }

            if (
              isFirstHoldEvent &&
              !isRecordingRef.current &&
              !isTranscribingRef.current &&
              recordingTimeoutRef.current === null
            ) {
              recordingTimeoutRef.current = setTimeout(async () => {
                const mode = await resolveVoiceMode(data.action, isSidebarVisibleRef.current);
                if (!isRecordingRef.current && !isTranscribingRef.current) {
                  posthog?.capture("voice_transcribe_start", { mode });
                  startVoiceRecordingRef.current(mode);
                }
              }, HOLD_LENGTH);
            }
          } else if (data.state === "keyup") {
            if (recordingTimeoutRef.current) {
              clearTimeout(recordingTimeoutRef.current);
              recordingTimeoutRef.current = null;
            }
            if (isRecordingRef.current) {
              stopVoiceRecordingRef.current();
              holdStartTimeRef.current = null;
              posthog?.capture("voice_transcribe_stop");
              return;
            }
            const holdDuration = holdStartTimeRef.current
              ? Date.now() - holdStartTimeRef.current
              : 0;
            if (holdDuration > 0 && holdDuration < HOLD_LENGTH) {
              toggleSidebar();
            } else {
              cancelRecordingRef.current();
            }
            holdStartTimeRef.current = null;
          }
        }
      }
    );

    const onShortcut = (shortcut: string) => {
      posthog?.capture("keyboard_shortcut", { shortcut });
      if (shortcut === "new-chat") {
        handleNewChat();
      } else if (shortcut === "send-message") {
        posthog?.capture("send_message_shortcut");
        if (sendMessageHandlerRef.current) sendMessageHandlerRef.current();
      } else if (shortcut === "take-screenshot") {
        posthog?.capture("take_screenshot_shortcut");
        if (screenshotHandlerRef.current) screenshotHandlerRef.current();
      } else if (shortcut === "quit-app") {
        posthog?.capture("quit_app_shortcut");
        if (window.electronAPI?.quitApp) {
          window.electronAPI.quitApp();
        }
      } else if (shortcut === "solve-selection") {
        if (solveHandlerRef.current) solveHandlerRef.current();
      } else if (shortcut === "legacy-toggle") {
        posthog?.capture("legacy_toggle_shortcut");
        toggleSidebar();

        // TODO legacy AI written state management. Remove
        try {
          const event = new CustomEvent("legacy-action-toggle");
          window.dispatchEvent(event);
        } catch {}
      }
    };
    window.electronAPI.onKeyboardShortcut(onShortcut);

    const offHide = window.electronAPI.onHideSidebar(() => {
      setSidebarVisible(false);
    });

    const offShow = window.electronAPI.onShowSidebar(() => {
      setSidebarVisible(true);
    });

    return () => {
      // Clean up any pending recording timeout
      if (recordingTimeoutRef.current) {
        clearTimeout(recordingTimeoutRef.current);
        recordingTimeoutRef.current = null;
      }

      offHide?.();
      offShow?.();
      offHoldShortcut?.();
      window.electronAPI.unregisterHoldShortcut?.("CmdOrCtrl+.");
      if (registeredMapRef.current) {
        void unregisterGlobalShortcuts(registeredMapRef.current);
        registeredMapRef.current = null;
      }
    };
  }, [toggleSidebar, handleNewChat, posthog, setSidebarVisible, isWindows]);

  useEffect(() => {
    return () => {
      window.electronAPI.removeKeyboardShortcutListeners();
    };
  }, []);

  const value: KeyboardContextType = {
    toggleSidebar,
    registerNewChatHandler,
    registerSendMessageHandler,
    registerScreenshotHandler,
    registerSolveHandler,
  };

  return <KeyboardContext.Provider value={value}>{children}</KeyboardContext.Provider>;
};
