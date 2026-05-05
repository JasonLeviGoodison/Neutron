import React, { createContext, useContext, ReactNode, useEffect, useRef, useState } from "react";
import { useAgent } from "./AgentContext";

const CLICKTHROUGH_ENABLED = true;

export interface ScreenContextType {
  clickThroughEnabled: boolean;
  setClickThroughEnabled: (enabled: boolean) => void;
}

const ScreenContext = createContext<ScreenContextType | undefined>(undefined);

export const useScreen = () => {
  const context = useContext(ScreenContext);
  if (context === undefined) {
    throw new Error("useScreen must be used within a ScreenProvider");
  }
  return context;
};

interface ScreenProviderProps {
  children: ReactNode;
}

export const ScreenProvider: React.FC<ScreenProviderProps> = ({ children }) => {
  const [clickThroughEnabled, setClickThroughEnabledState] = useState(CLICKTHROUGH_ENABLED);
  const isInInteractiveZoneRef = useRef(false);

  const { computerUseEnabled, isAgentRunning } = useAgent();

  useEffect(() => {
    const apply = async () => {
      try {
        if (clickThroughEnabled) {
          await window.electronAPI?.enableClickThrough?.();
        } else {
          await window.electronAPI?.disableClickThrough?.();
        }
      } catch {}
    };
    apply();
  }, [clickThroughEnabled]);

  useEffect(() => {
    if (!clickThroughEnabled) return;

    const evaluateTarget = async (target: EventTarget | null) => {
      try {
        const element = target as Element | null;
        const isImportant = !!element?.closest?.("[data-overlay-interactive-important]");
        const isInteractive = !!element?.closest?.("[data-overlay-interactive]");

        // Simple: should we disable click-through right now?
        const isComputerUseActive = computerUseEnabled && isAgentRunning;
        const shouldDisable = isImportant || (isInteractive && !isComputerUseActive);

        // Only call IPC if state is actually changing
        if (shouldDisable && !isInInteractiveZoneRef.current) {
          isInInteractiveZoneRef.current = true;
          await window.electronAPI?.disableClickThrough?.();
        } else if (!shouldDisable && isInInteractiveZoneRef.current) {
          isInInteractiveZoneRef.current = false;
          await window.electronAPI?.enableClickThrough?.();
        }
      } catch {}
    };

    const handlePointerMove = (e: MouseEvent) => evaluateTarget(e.target);
    const handlePointerDown = (e: MouseEvent) => evaluateTarget(e.target);

    document.addEventListener("mousemove", handlePointerMove, { passive: true });
    document.addEventListener("mousedown", handlePointerDown, { passive: true });

    return () => {
      document.removeEventListener("mousemove", handlePointerMove);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [clickThroughEnabled, computerUseEnabled, isAgentRunning]);

  const setClickThroughEnabled = (enabled: boolean) => {
    setClickThroughEnabledState(enabled);
  };

  const value: ScreenContextType = {
    clickThroughEnabled,
    setClickThroughEnabled,
  };

  return <ScreenContext.Provider value={value}>{children}</ScreenContext.Provider>;
};
