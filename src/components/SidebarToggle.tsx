import React, { useEffect, useState, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useFloatingTogglePosition } from "../hooks/useFloatingTogglePosition";
import { useVoiceRecordingContext } from "../contexts/VoiceRecordingContext";
import VoiceRecordingIndicator from "./VoiceRecordingIndicator";
import { Loader2 } from "lucide-react";
import { useAutoInsertStreaming } from "../hooks/useAutoInsertStreaming";
import { useAgent } from "../contexts/AgentContext";
import { useApp } from "../contexts/AppContext";
import { useNotification } from "../contexts/NotificationContext";
import NotificationBubble from "./ui/NotificationBubble";

interface SidebarToggleProps {}

const SidebarToggle: React.FC<SidebarToggleProps> = () => {
  const { isSidebarVisible, toggleSidebar, sidebarToggleDisplay } = useApp();
  const {
    isRecording,
    isTranscribing,
    audioLevel,
    startVoiceRecording,
    stopVoiceRecording,
    cancelRecording,
  } = useVoiceRecordingContext();

  const {
    positionYPercent,
    positionXPercent,
    isDragging,
    isSnapping,
    toggleRef,
    onMouseDown,
    onClickGuard,
  } = useFloatingTogglePosition();

  const [isHoldingForVoice, setIsHoldingForVoice] = useState(false);

  const { enabledAutoInsert } = useAutoInsertStreaming();
  const { isStreamingContent, isAgentRunning } = useAgent();
  const { notification, isShowing, click } = useNotification();
  const { isWindows } = useApp();

  const shortcutKeys = useMemo<(string | React.ReactNode)[]>(() => {
    return [isWindows ? "Ctrl" : "⌥ right"];
  }, [isWindows]);

  const isAutoInserting = enabledAutoInsert && isStreamingContent;

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isHoldingForVoice) {
        return;
      }
      if (onClickGuard(e)) return;
      if (isRecording) return;
      toggleSidebar();
    },
    [onClickGuard, toggleSidebar, isRecording, isHoldingForVoice]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onMouseDown(e);
    },
    [onMouseDown]
  );

  const handleMouseDownForVoice = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      if (isRecording || isTranscribing || isAutoInserting) return;

      e.preventDefault();
      e.stopPropagation();

      setIsHoldingForVoice(true);
      startVoiceRecording();
    },
    [isDragging, isRecording, isTranscribing, isAutoInserting, startVoiceRecording]
  );

  const handleMouseUpForVoice = useCallback(() => {
    if (isHoldingForVoice) {
      setIsHoldingForVoice(false);
      if (isRecording) {
        stopVoiceRecording();
      } else {
        cancelRecording();
      }
    }
  }, [isHoldingForVoice, stopVoiceRecording, cancelRecording, isRecording]);

  useEffect(() => {
    if (isHoldingForVoice) {
      window.addEventListener("mouseup", handleMouseUpForVoice);
      return () => {
        window.removeEventListener("mouseup", handleMouseUpForVoice);
      };
    }
  }, [isHoldingForVoice, handleMouseUpForVoice]);

  useEffect(() => {
    let intervalId: number | null = null;
    let lastRun = 0;
    const THROTTLE_MS = 400;

    const tryMoveToCursor = () => {
      const now = Date.now();
      if (now - lastRun < THROTTLE_MS) return;
      lastRun = now;
      try {
        window.electronAPI?.moveToCursorDisplay?.();
      } catch {}
    };

    if (!isSidebarVisible) {
      tryMoveToCursor();
      intervalId = window.setInterval(tryMoveToCursor, THROTTLE_MS);
    }

    return () => {
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [isSidebarVisible]);

  const buttonShapeClass =
    sidebarToggleDisplay === "bar" ? "w-16 h-6 rounded-full" : "w-8 h-8 rounded-full";

  return (
    <AnimatePresence>
      {!isSidebarVisible && (
        <motion.div
          ref={toggleRef}
          className={`fixed z-50 ${isSnapping ? "transition-all duration-200 ease-out" : ""}`}
          data-overlay-interactive
          style={{
            top: `${positionYPercent}%`,
            left: `${positionXPercent}%`,
            transform: "translate(-50%, -50%)",
          }}
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 20 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          <AnimatePresence>
            {isShowing && notification && (
              <NotificationBubble
                key={notification.id}
                text={notification.text}
                onClick={click}
                shortcutKeys={shortcutKeys}
                anchorXPercent={positionXPercent}
                anchorYPercent={positionYPercent}
              />
            )}
          </AnimatePresence>
          <motion.button
            onClick={handleClick}
            onMouseDown={handleMouseDownForVoice}
            className={`relative ${buttonShapeClass} bg-transparent hover:bg-white/10 transition-all duration-200 hover:scale-105 active:scale-95 focus:outline-none group ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            title={
              isRecording
                ? "Recording..."
                : isTranscribing
                ? "Transcribing..."
                : isAutoInserting
                ? "Auto-inserting..."
                : "Hold for voice or click to open"
            }
            aria-label="AI Assistant"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.95 }}
          >
            <AnimatePresence mode="wait">
              {isRecording ? (
                <VoiceRecordingIndicator key="recording" audioLevel={audioLevel} />
              ) : isTranscribing || isAutoInserting || isStreamingContent || isAgentRunning ? (
                <motion.div
                  key="loading"
                  className="absolute inset-0 flex items-center justify-center bg-white rounded-full"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <Loader2 className="w-6 h-6 text-black animate-spin" />
                </motion.div>
              ) : sidebarToggleDisplay === "bar" ? (
                <div
                  key="idle-bar"
                  className="absolute inset-0 flex items-center justify-center transition pointer-events-auto"
                  data-overlay-interactive
                  onMouseDown={handleMouseDown}
                  title="Drag"
                >
                  <div className="h-[4px] w-10 rounded-full bg-black/80 group-hover:bg-black" />
                </div>
              ) : (
                <div
                  key="idle"
                  className="absolute inset-0 flex items-center justify-center bg-black/40 transition pointer-events-auto"
                  style={{
                    borderRadius: "100px",
                  }}
                  data-overlay-interactive
                  onMouseDown={handleMouseDown}
                  title="Drag"
                >
                  <img
                    src="assets/icons/icon-512x512.png"
                    alt="AI Assistant"
                    className="rounded-lg pointer-events-none select-none drop-shadow-sm"
                    style={{
                      width: "100%",
                      height: "100%",
                    }}
                    draggable={true}
                  />
                </div>
              )}
            </AnimatePresence>
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SidebarToggle;
