import React, { useState, useEffect } from "react";
import { Monitor, ChevronDown, Loader2 } from "lucide-react";

interface ScreenSource {
  id: string;
  name: string;
  thumbnail: string;
}

interface ScreenSelectorProps {
  selectedScreen: ScreenSource | null;
  onScreenSelect: (screen: ScreenSource) => void;
  disabled?: boolean;
}

const ScreenSelector: React.FC<ScreenSelectorProps> = ({
  selectedScreen,
  onScreenSelect,
  disabled = false,
}) => {
  const [screens, setScreens] = useState<ScreenSource[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadScreens = async () => {
      try {
        setIsLoading(true);
        const sources = await window.electronAPI.getScreenSources();
        setScreens(sources);

        // Auto-select first screen if none selected
        if (sources.length > 0 && !selectedScreen) {
          onScreenSelect(sources[0]);
        }
      } catch (error) {
        console.error("Failed to load screen sources:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadScreens();
  }, [selectedScreen, onScreenSelect]);

  // Note: We don't manage click-through in modals since the user should always
  // be able to interact with modal content

  if (isLoading) {
    return (
      <div className="relative w-full">
        <div className="flex items-center gap-2 text-white">
          <Loader2 size={16} className="animate-spin" />
          <span>Loading screens...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <button
        className={`flex items-center gap-2 w-full p-3 bg-zinc-900/80 border border-zinc-800/60 rounded-lg text-white text-sm cursor-pointer transition-all duration-200 ease-in-out hover:border-white/40 hover:bg-zinc-800/60 disabled:opacity-50 disabled:cursor-not-allowed ${
          isOpen ? "border-white/40 rounded-b-none" : ""
        } ${disabled ? "hover:border-zinc-800/60 hover:bg-zinc-900/80" : ""}`}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
      >
        <Monitor size={16} />
        <span>{selectedScreen ? selectedScreen.name : "Select screen"}</span>
        <ChevronDown
          size={16}
          className={`ml-auto transition-transform duration-200 ease-in-out ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && !disabled && (
        <div className="absolute top-full left-0 right-0 bg-zinc-900/95 border border-zinc-800/60 border-t-0 rounded-b-lg backdrop-blur-xl z-[1000] max-h-[300px] overflow-y-auto">
          {screens.map((screen, index) => (
            <div
              key={screen.id}
              className={`flex items-center gap-3 p-3 cursor-pointer transition-colors duration-200 border-b border-zinc-800/40 last:border-b-0 hover:bg-zinc-800/60 ${
                selectedScreen?.id === screen.id ? "bg-blue-500/20 border-blue-500/40" : ""
              }`}
              onClick={() => {
                onScreenSelect(screen);
                setIsOpen(false);
              }}
            >
              <div className="w-10 h-6 rounded overflow-hidden bg-zinc-800/60 flex items-center justify-center">
                <img
                  src={screen.thumbnail}
                  alt={screen.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1">
                <div className="text-white text-sm font-medium">{screen.name}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ScreenSelector;
