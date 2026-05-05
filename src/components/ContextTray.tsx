import React, { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import GlassButton from "./ui/GlassButton";
import { useScreenshot } from "../contexts/ScreenshotContext";
import { useRunningApps } from "../contexts/RunningAppContext";
import ContextAddModal from "./ContextAddModal";
import ContextListModal from "./ContextListModal";

interface ContextTrayProps {}

const ContextTray: React.FC<ContextTrayProps> = ({}) => {
  const { screenshotPreviews, removeScreenshot, clearAllScreenshots } = useScreenshot();
  const { frontmost, attachedFiles, removeFile } = useRunningApps();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const items = [...attachedFiles];
  const hasAnything = !!frontmost || screenshotPreviews.length > 0 || items.length > 0;
  if (!hasAnything) return null;

  const formatWindowLabel = useMemo(
    () => (appName?: string, windowTitle?: string) => {
      const raw = (windowTitle || appName || "").trim();
      if (!raw) return "";
      const first = raw.split(" — ")[0] || raw;
      return first;
    },
    []
  );

  return (
    <div
      className="flex items-center gap-2 flex-1 h-10 mr-2 min-w-0"
      style={{ fontFamily: "'SF Pro', -apple-system, BlinkMacSystemFont, sans-serif" }}
    >
      <GlassButton
        asCircle
        onClick={() => setIsAddOpen(true)}
        title="Add context"
        className="flex-shrink-0"
      >
        <Plus className="w-4 h-4" />
      </GlassButton>
      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto overflow-y-hidden flex-1 min-w-0 scrollbar-hidden">
        {frontmost && (
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-2xl h-7 bg-gradient-to-b from-[rgba(255,255,255,0.56)] to-[rgba(255,255,255,0.28)] text-[#212121] text-[14px] flex-shrink-0 max-w-[150px] shadow-[0_1px_2px_rgba(0,0,0,0.08),_inset_0_1px_2px_rgba(255,255,255,0.25)]"
            title={`${frontmost.appName}${frontmost.windowTitle ? " — " : ""}${
              frontmost.windowTitle || ""
            }`}
          >
            <div className="w-5 h-5 rounded overflow-hidden flex-shrink-0">
              {frontmost.appIcon ? (
                <img
                  src={`data:image/png;base64,${frontmost.appIcon}`}
                  alt="app"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full" />
              )}
            </div>
            <div className="min-w-0 flex-1 h-5 flex items-center">
              <span className="text-[#212121] truncate leading-none max-w-[100px] text-[14px]">
                {formatWindowLabel(frontmost.appName, frontmost.windowTitle)}
              </span>
            </div>
          </div>
        )}
        {items.length > 0 && (
          <div className="flex items-center gap-1.5 flex-nowrap">
            <button
              onClick={() => setIsListOpen(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-2xl h-7 bg-gradient-to-b from-[rgba(255,255,255,0.56)] to-[rgba(255,255,255,0.28)] text-[14px] text-[#212121] flex-shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.08),_inset_0_1px_2px_rgba(255,255,255,0.25)]"
              title={`${items.length} item${items.length === 1 ? "" : "s"}`}
            >
              +{items.length} items
            </button>
          </div>
        )}

        {screenshotPreviews.length > 0 && (
          <>
            <div className="flex items-center gap-1.5 flex-nowrap">
              {screenshotPreviews.map((screenshot, index) => (
                <div
                  key={index}
                  className="relative w-10 h-7 rounded overflow-hidden group flex-shrink-0"
                >
                  <img
                    src={screenshot}
                    alt={`Screenshot ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    onClick={() => removeScreenshot(index)}
                    className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Remove screenshot"
                  >
                    <X className="w-2 h-2" />
                  </button>
                </div>
              ))}
            </div>
            {screenshotPreviews.length > 1 && (
              <button
                onClick={clearAllScreenshots}
                className="text-xs text-red-500 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-900/20 px-2 py-1 rounded hover:bg-red-50 transition-colors h-6 flex-shrink-0"
                title="Clear all screenshots"
              >
                Clear all
              </button>
            )}
          </>
        )}
      </div>

      <ContextAddModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <ContextListModal isOpen={isListOpen} onClose={() => setIsListOpen(false)} />
    </div>
  );
};

export default ContextTray;
