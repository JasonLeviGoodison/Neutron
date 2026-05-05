import React from "react";
import { useScreenRecordingContext } from "../contexts/ScreenRecordingContext";
import { useScreen } from "../contexts/ScreenContext";

const RecordingIndicator: React.FC = () => {
  const { isRecording, recordingTimeLeft, stopRecording } = useScreenRecordingContext();

  if (!isRecording) {
    return null;
  }

  return (
    <>
      <div
        className="fixed top-5 left-1/2 transform -translate-x-1/2 z-[10000] pointer-events-auto"
        data-overlay-interactive
      >
        <div className="flex items-center justify-center gap-2 bg-zinc-900/95 backdrop-blur-xl border border-red-500/50 rounded-xl px-4 py-3 text-white text-sm font-semibold shadow-2xl shadow-red-500/20 min-w-[200px]">
          <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
          <span>Recording... {recordingTimeLeft}s</span>
          <button
            onClick={stopRecording}
            className="bg-red-500/20 border border-red-500/40 rounded-md text-white cursor-pointer px-3 py-1 text-xs font-semibold transition-all duration-200 hover:bg-red-500/30 hover:border-red-500/60 hover:-translate-y-0.5 ml-2"
          >
            Stop
          </button>
        </div>
      </div>

      <style>{`
        @keyframes recording-pulse {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
          }
          50% {
            opacity: 0.7;
            transform: scale(1.1);
          }
        }
        
        .animate-recording-pulse {
          animation: recording-pulse 1.5s ease-in-out infinite;
        }
      `}</style>
    </>
  );
};

export default RecordingIndicator;
