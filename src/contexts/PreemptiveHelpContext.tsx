import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { useRunningApps } from "./RunningAppContext";
import { PreemptiveHelpCategory } from "../lib/types";
import { classifyActivity } from "../lib/utils";
import { SuggestionRuleEngine, Suggestion } from "../lib/suggestion-rules";
import { defaultSuggestionRules } from "../lib/rules";

export type PreemptiveHelpContextValue = {
  classification?: PreemptiveHelpCategory;
  appName?: string;
  windowTitle?: string;
  getSuggestions: (options?: { max?: number; hideCompleted?: boolean }) => Promise<Suggestion[]>;
};

const PreemptiveHelpContext = createContext<PreemptiveHelpContextValue | undefined>(undefined);

export const usePreemptiveHelp = (): PreemptiveHelpContextValue => {
  const ctx = useContext(PreemptiveHelpContext);
  if (!ctx) throw new Error("usePreemptiveHelp must be used within PreemptiveHelpProvider");
  return ctx;
};

export const PreemptiveHelpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { frontmost } = useRunningApps();

  const [classification, setClassification] = useState<PreemptiveHelpCategory | undefined>();

  const engineRef = useRef<SuggestionRuleEngine>(new SuggestionRuleEngine(defaultSuggestionRules));

  useEffect(() => {
    const currentApp = frontmost?.appName || "";
    const currentWindow = frontmost?.windowTitle || "";
    if (!currentApp && !currentWindow) {
      setClassification(undefined);
      return;
    }
    const newClassification = classifyActivity(currentApp, currentWindow);
    setClassification(newClassification);
  }, [frontmost]);

  const getSuggestions = useCallback(
    async (options?: { max?: number; hideCompleted?: boolean }): Promise<Suggestion[]> => {
      const currentApp = frontmost?.appName || "";
      const currentWindow = frontmost?.windowTitle || "";
      const max = options?.max ?? 3;
      const base = engineRef.current.getSuggestions(
        classification as PreemptiveHelpCategory,
        currentApp,
        currentWindow,
        max
      );

      try {
        const gated = await Promise.all(
          base.map(async (s) => {
            // require setting key gate
            if (s.requiresSettingKey) {
              try {
                const g = await window.electronAPI.getInternalSetting(s.requiresSettingKey);
                if (!g?.value) return { s, hide: true };
              } catch {
                return { s, hide: true };
              }
            }

            if (options?.hideCompleted && s.onceKey) {
              try {
                const val = await window.electronAPI.getInternalSetting(s.onceKey);
                return { s, hide: !!val?.value };
              } catch {
                return { s, hide: false };
              }
            }

            return { s, hide: false };
          })
        );
        return gated
          .filter((r) => !r.hide)
          .map((r) => r.s)
          .slice(0, max);
      } catch {
        return base.slice(0, max);
      }
    },
    [frontmost, classification]
  );

  const value = useMemo(
    () => ({
      classification,
      appName: frontmost?.appName,
      windowTitle: frontmost?.windowTitle,
      getSuggestions,
    }),
    [classification, frontmost?.appName, frontmost?.windowTitle]
  );

  return <PreemptiveHelpContext.Provider value={value}>{children}</PreemptiveHelpContext.Provider>;
};
