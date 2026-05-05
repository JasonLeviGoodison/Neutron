import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useKeyboard } from "./KeyboardContext";

export interface ScreenshotContextType {
  screenshotPreviews: string[];
  addScreenshot: () => Promise<void>;
  removeScreenshot: (index: number) => void;
  clearAllScreenshots: () => void;
  maxScreenshots: number;
}

const ScreenshotContext = createContext<ScreenshotContextType | undefined>(undefined);

export const useScreenshot = (): ScreenshotContextType => {
  const context = useContext(ScreenshotContext);
  if (!context) {
    throw new Error("useScreenshot must be used within a ScreenshotProvider");
  }
  return context;
};

interface ScreenshotProviderProps {
  children: ReactNode;
  maxScreenshots?: number;
}

export const ScreenshotProvider: React.FC<ScreenshotProviderProps> = ({
  children,
  maxScreenshots = 5,
}) => {
  const [screenshotPreviews, setScreenshotPreviews] = useState<string[]>([]);
  const { registerScreenshotHandler } = useKeyboard();

  const addScreenshot = async () => {
    if (screenshotPreviews.length >= maxScreenshots) return;

    try {
      const base64 = await window.electronAPI.takeScreenshot();
      if (base64) {
        const newScreenshot = `data:image/png;base64,${base64}`;
        setScreenshotPreviews((prev) => [...prev, newScreenshot]);
      }
    } catch (e) {
      console.error("Failed to take screenshot", e);
    }
  };

  const removeScreenshot = (index: number) => {
    setScreenshotPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const clearAllScreenshots = () => {
    setScreenshotPreviews([]);
  };

  // Register keyboard shortcut handler
  useEffect(() => {
    registerScreenshotHandler(() => {
      if (screenshotPreviews.length < maxScreenshots) {
        addScreenshot();
      }
    });
  }, [registerScreenshotHandler, screenshotPreviews.length, maxScreenshots]);

  const value: ScreenshotContextType = {
    screenshotPreviews,
    addScreenshot,
    removeScreenshot,
    clearAllScreenshots,
    maxScreenshots,
  };

  return <ScreenshotContext.Provider value={value}>{children}</ScreenshotContext.Provider>;
};
