import React from "react";
import { Lock } from "lucide-react";

interface ScreenLockProps {
  isLocked: boolean;
  onEmergencyUnlock?: () => void;
}

const ScreenLock: React.FC<ScreenLockProps> = ({ isLocked, onEmergencyUnlock }) => {
  if (!isLocked) return null;

  return (
    <div className="fixed top-5 left-0 right-0 z-[9999] pointer-events-none flex justify-center">
      <div
        className="bg-gray-900/95 rounded-xl p-5 text-center text-white max-w-[280px] shadow-2xl pointer-events-auto"
        data-overlay-interactive
      >
        <div className="text-4xl mb-3 flex animate-pulse w-full justify-center p-2">
          <Lock size={32} className="justify-center margin-auto" />
        </div>
        <div className="text-lg font-semibold mb-1.5 text-white">AI Agent Active</div>
        <div className="text-sm mb-2 text-gray-300">Please do not type or click.</div>
        <div className="text-xs text-gray-400 mb-4 leading-relaxed">
          The system is working.
          <br />
          Computer-use might be slow. This is a new feature and it's still in development.
        </div>
        {onEmergencyUnlock && (
          <button
            className="bg-red-500/80 hover:bg-red-500 border-0 rounded-md text-white px-4 py-2 text-xs cursor-pointer transition-colors duration-200"
            onClick={onEmergencyUnlock}
            data-overlay-interactive-important
          >
            Stop
          </button>
        )}
      </div>
    </div>
  );
};

export default ScreenLock;
