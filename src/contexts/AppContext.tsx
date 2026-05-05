import React, { createContext, useContext, useEffect, useState } from "react";
import { usePostHog } from "../lib/analytics";
import { useUserConfig } from "../hooks/useUserConfig";
import { UserConfig } from "../lib/types";
import DatadogLogger from "../lib/logger";
import {
  getRainbowBackgroundEnabled,
  setRainbowBackgroundEnabled as persistRainbowBackgroundEnabled,
  getScreenShareHidden,
  setScreenShareHidden as persistScreenShareHidden,
  getSidebarToggleDisplay,
  setSidebarToggleDisplay as persistSidebarToggleDisplay,
} from "../lib/settings";
import { SidebarToggleDisplayMode } from "../../shared/types/settings";

type AppContextValue = {
  isOnboardingVisible: boolean;
  setOnboardingVisible: (v: boolean) => void;
  isWindows: boolean;

  onboardingStep: OnboardingStep;
  setOnboardingStep: (step: OnboardingStep) => void;

  markOnboardingComplete: () => Promise<void>;

  // User config
  userConfig: UserConfig | null;
  isLoadingUserConfig: boolean;

  isSidebarVisible: boolean;
  setSidebarVisible: (v: boolean) => void;
  toggleSidebar: () => void;
  isRainbowBackgroundEnabled: boolean;
  setRainbowBackgroundEnabled: (value: boolean) => void;
  isScreenShareHidden: boolean;
  setScreenShareHidden: (value: boolean) => void;
  sidebarToggleDisplay: SidebarToggleDisplayMode;
  setSidebarToggleDisplay: (value: SidebarToggleDisplayMode) => void;
};

export enum OnboardingStep {
  Permissions = 0,
  Keys = 1,
  Demo = 2,
  Demo2 = 3,
  Complete = 4,
  Welcome = 5,
}

export const OnboardingTotalSteps = 6;

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const useApp = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnboardingVisible, setOnboardingVisible] = useState<boolean>(false);
  const [isWindows, setIsWindows] = useState<boolean>(false);
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>(OnboardingStep.Welcome);
  const [isPackaged, setIsPackaged] = useState<boolean>(false);
  const [isSidebarVisible, setSidebarVisible] = useState<boolean>(false);
  const [isRainbowBackgroundEnabled, setRainbowBackgroundEnabledState] = useState<boolean>(true);
  const [isScreenShareHidden, setScreenShareHiddenState] = useState<boolean>(false);
  const [sidebarToggleDisplay, setSidebarToggleDisplayState] =
    useState<SidebarToggleDisplayMode>("icon");
  const posthog = usePostHog();

  const { data: userConfig, isLoading: isLoadingUserConfig } = useUserConfig();

  useEffect(() => {
    const init = async () => {
      try {
        // Get platform info from backend
        const platformResp = await window.electronAPI.getPlatformInfo();
        const platformIsWindows = platformResp?.success && platformResp.isWindows;
        setIsWindows(!!platformIsWindows);
        if (platformResp?.success && platformResp.version) {
          try {
            posthog?.capture("app_version", {
              version: platformResp.version,
              platform: platformResp.platform,
              isWindows: platformIsWindows,
              isPackaged: platformResp.isPackaged,
            });
          } catch {}
        }

        const completedResp = await window.electronAPI.isOnboardingComplete();
        const shouldShow = !(completedResp?.success && completedResp.completed);
        setOnboardingVisible(shouldShow);

        setIsPackaged(platformResp.isPackaged);
        DatadogLogger.initialize(platformResp.isPackaged);
        DatadogLogger.info("App initialized");

        // On bootup, check permissions (moved from App.tsx)
        if (!shouldShow && !platformIsWindows) {
          // Only check permissions if onboarding is complete and we're not on Windows
          try {
            console.log("🔐 Checking permissions on app startup...");
            const hasAccess = await window.electronAPI.checkAccessibilityPermissions();
            const hasScreen = await window.electronAPI.checkScreenRecordingPermissions();

            if (hasAccess && hasScreen) {
              DatadogLogger.info("✅ All permissions granted");
            } else {
              DatadogLogger.info("⚠️ Some permissions missing - will be requested when needed");
            }
          } catch (error) {
            console.warn("Failed to check permissions:", error);
          }
        }
      } catch {}
    };
    init();
  }, []);

  const markOnboardingComplete = async () => {
    try {
      await window.electronAPI.markOnboardingComplete();
      setOnboardingVisible(false);

      setOnboardingStep(OnboardingStep.Welcome);
    } catch {}
  };

  const toggleSidebar = () => {
    setSidebarVisible(!isSidebarVisible);
  };

  useEffect(() => {
    let active = true;
    getRainbowBackgroundEnabled().then((enabled) => {
      if (active) {
        setRainbowBackgroundEnabledState(enabled);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateRainbowBackgroundEnabled = (enabled: boolean) => {
    setRainbowBackgroundEnabledState(enabled);
    persistRainbowBackgroundEnabled(enabled);
  };

  useEffect(() => {
    let mounted = true;
    getScreenShareHidden().then((enabled) => {
      if (!mounted) return;
      setScreenShareHiddenState(enabled);
      try {
        window.electronAPI?.setScreenShareHidden?.(enabled);
      } catch {}
    });
    return () => {
      mounted = false;
    };
  }, []);

  const updateScreenShareHidden = (enabled: boolean) => {
    setScreenShareHiddenState(enabled);
    persistScreenShareHidden(enabled);
    try {
      window.electronAPI?.setScreenShareHidden?.(enabled);
    } catch {}
  };

  useEffect(() => {
    let mounted = true;
    getSidebarToggleDisplay().then((mode) => {
      if (!mounted) return;
      setSidebarToggleDisplayState(mode);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const updateSidebarToggleDisplay = (mode: SidebarToggleDisplayMode) => {
    setSidebarToggleDisplayState(mode);
    persistSidebarToggleDisplay(mode);
  };

  useEffect(() => {
    if (isOnboardingVisible) {
      window.electronAPI.openPermissionsWindow();
    }
  }, [isOnboardingVisible]);

  const value: AppContextValue = {
    isOnboardingVisible,
    setOnboardingVisible,
    isWindows,
    onboardingStep,
    setOnboardingStep,
    markOnboardingComplete,
    userConfig: userConfig || null,
    isLoadingUserConfig,
    isSidebarVisible,
    setSidebarVisible,
    toggleSidebar,
    isRainbowBackgroundEnabled,
    setRainbowBackgroundEnabled: updateRainbowBackgroundEnabled,
    isScreenShareHidden,
    setScreenShareHidden: updateScreenShareHidden,
    sidebarToggleDisplay,
    setSidebarToggleDisplay: updateSidebarToggleDisplay,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
