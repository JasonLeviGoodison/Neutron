import React, { createContext, useContext, ReactNode, useEffect, useRef, useState } from "react";

const CLICKTHROUGH_ENABLED = true;

export interface PermissionsScreenContextType {
  clickThroughEnabled: boolean;
  setClickThroughEnabled: (enabled: boolean) => void;
}

const PermissionsScreenContext = createContext<PermissionsScreenContextType | undefined>(undefined);

export const usePermissionsScreen = () => {
  const context = useContext(PermissionsScreenContext);
  if (context === undefined) {
    throw new Error("usePermissionsScreen must be used within a PermissionsScreenProvider");
  }
  return context;
};

interface PermissionsScreenProviderProps {
  children: ReactNode;
}

export const PermissionsScreenProvider: React.FC<PermissionsScreenProviderProps> = ({
  children,
}) => {
  const [clickThroughEnabled, setClickThroughEnabledState] = useState(CLICKTHROUGH_ENABLED);
  const isInInteractiveZoneRef = useRef(false);

  useEffect(() => {
    const apply = async () => {
      if (clickThroughEnabled) {
        await window.electronAPI?.enableClickThrough?.();
      } else {
        await window.electronAPI?.disableClickThrough?.();
      }
    };
    apply();
  }, [clickThroughEnabled]);

  useEffect(() => {
    if (!clickThroughEnabled) return;

    const evaluateTarget = async (target: EventTarget | null) => {
      const element = target as Element | null;
      const isImportant = !!element?.closest?.("[data-overlay-interactive-important]");
      const isInteractive = !!element?.closest?.("[data-overlay-interactive]");

      const shouldDisable = isImportant || isInteractive;

      if (shouldDisable && !isInInteractiveZoneRef.current) {
        isInInteractiveZoneRef.current = true;
        await window.electronAPI?.disableClickThrough?.();
      } else if (!shouldDisable && isInInteractiveZoneRef.current) {
        isInInteractiveZoneRef.current = false;
        await window.electronAPI?.enableClickThrough?.();
      }
    };

    const handlePointerMove = (e: MouseEvent) => evaluateTarget(e.target);
    const handlePointerDown = (e: MouseEvent) => evaluateTarget(e.target);

    document.addEventListener("mousemove", handlePointerMove, { passive: true });
    document.addEventListener("mousedown", handlePointerDown, { passive: true });

    return () => {
      document.removeEventListener("mousemove", handlePointerMove);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [clickThroughEnabled]);

  const setClickThroughEnabled = (enabled: boolean) => {
    setClickThroughEnabledState(enabled);
  };

  const value: PermissionsScreenContextType = {
    clickThroughEnabled,
    setClickThroughEnabled,
  };

  return (
    <PermissionsScreenContext.Provider value={value}>{children}</PermissionsScreenContext.Provider>
  );
};
