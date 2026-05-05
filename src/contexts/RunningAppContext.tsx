import React, { createContext, useContext, useEffect, useMemo, useState, useRef } from "react";
import { useApp } from "./AppContext";
import { FileContextItem, ContextFile } from "../types/context";
import { fileIdFromPath } from "../lib/utils";
import { AdditionalAppContext } from "../requests/types";

export type RunningWindow = {
  appName: string;
  windowTitle: string;
  appIcon?: string;
  textContent?: string;
};

type RunningAppContextType = {
  frontmost?: RunningWindow;
  selectedText?: string;
  clipboardText?: string;

  attachedFiles: FileContextItem[];
  addFile: (file: ContextFile) => void;
  removeFile: (id: string) => void;
  clearAttached: () => void;
  toAdditionalAppContexts: () => AdditionalAppContext[];
};

const RunningAppContext = createContext<RunningAppContextType>({
  attachedFiles: [],
  addFile: () => {},
  removeFile: () => {},
  clearAttached: () => {},
  toAdditionalAppContexts: () => [],
});

export const useRunningApps = () => useContext(RunningAppContext);

export const RunningAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [frontmost, setFrontmost] = useState<RunningWindow | undefined>(undefined);
  const [selectedText, setSelectedText] = useState<string>("");
  const [clipboardText, setClipboardText] = useState<string>("");
  const [attachedFiles, setAttachedFiles] = useState<FileContextItem[]>([]);
  const { isOnboardingVisible, onboardingStep } = useApp();

  const prevAppNameRef = useRef<string | undefined>(undefined);
  const prevWindowTitleRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    let interval: any;

    const tick = async () => {
      let hasAccess = true;
      try {
        hasAccess = await window.electronAPI.checkAccessibilityPermissions();
      } catch {}

      // Only fetch data that may require accessibility if granted
      if (hasAccess) {
        try {
          const fm = await window.electronAPI.getFrontmostAppInfo();
          if (fm?.success && fm.info) {
            setFrontmost({
              appName: fm.info.appName || "",
              windowTitle: fm.info.windowTitle || "",
              appIcon: fm.info.appIcon || "",
              textContent: fm.info.textContent || "",
            });
          }
        } catch {}
        try {
          const sel = await window.electronAPI.getSelectedText();
          if (sel?.success) setSelectedText(sel.text || "");
        } catch {}
        // Window list no longer used
      } else {
        // If no access, clear data that depends on it
        setFrontmost(undefined);
        setSelectedText("");
      }

      // Clipboard does not require accessibility permissions
      try {
        const clip = await window.electronAPI.getClipboardText();
        if (clip?.success) setClipboardText(clip.text || "");
      } catch {}
    };

    const start = async () => {
      await tick();
      interval = setInterval(tick, 2000);
    };

    if (!isOnboardingVisible || onboardingStep >= 1) {
      start();
    }

    return () => {
      interval && clearInterval(interval);
    };
  }, [isOnboardingVisible, onboardingStep]);

  useEffect(() => {
    const currentAppName = frontmost?.appName;
    const currentWindowTitle = frontmost?.windowTitle;
    prevAppNameRef.current = currentAppName;
    prevWindowTitleRef.current = currentWindowTitle;
  }, [frontmost]);

  const addFile = (file: ContextFile) => {
    const item: FileContextItem = {
      type: "file",
      id: fileIdFromPath(file.path),
      name: file.name,
      path: file.path,
    };
    setAttachedFiles((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      return exists ? prev : [...prev, item];
    });
  };

  const removeFile = (id: string) => {
    setAttachedFiles((prev) => prev.filter((i) => i.id !== id));
  };

  const clearAttached = () => {
    setAttachedFiles([]);
  };

  const toAdditionalAppContexts = (): AdditionalAppContext[] => {
    const contexts: AdditionalAppContext[] = [];
    if (frontmost) {
      const base: AdditionalAppContext = {
        appNames: frontmost.appName ? [frontmost.appName] : undefined,
        windowTitles: frontmost.windowTitle ? [frontmost.windowTitle] : undefined,
        textContent: frontmost.textContent || undefined,
        selectedText: selectedText || undefined,
        clipboardText: clipboardText || undefined,
      };
      contexts.push(base);
    } else {
      if (selectedText || clipboardText) contexts.push({ selectedText, clipboardText });
    }
    return contexts;
  };

  const value = useMemo(
    () => ({
      frontmost,
      selectedText,
      clipboardText,
      attachedFiles,
      addFile,
      removeFile,
      clearAttached,
      toAdditionalAppContexts,
    }),
    [frontmost, selectedText, clipboardText, attachedFiles]
  );

  return <RunningAppContext.Provider value={value}>{children}</RunningAppContext.Provider>;
};
