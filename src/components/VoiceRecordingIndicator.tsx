import React from "react";
import { motion } from "framer-motion";
import { Mic } from "lucide-react";

interface VoiceRecordingIndicatorProps {
  audioLevel: number;
}

const VoiceRecordingIndicator: React.FC<VoiceRecordingIndicatorProps> = ({ audioLevel }) => {
  const scale = 1 + audioLevel * 2.5;
  const opacity = 0.6 + audioLevel * 0.4;

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center pointer-events-none"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Red pulsing background with blur */}
      <motion.div
        className="absolute inset-0 rounded-full bg-red-500"
        animate={{
          scale,
          opacity,
        }}
        transition={{
          duration: 0.1,
          ease: "easeOut",
        }}
        style={{
          filter: "blur(8px)",
        }}
      />

      {/* Red outer ring */}
      <motion.div
        className="absolute inset-0 rounded-full border-2 border-red-500"
        animate={{
          scale: scale * 1.2,
          opacity: opacity * 0.5,
        }}
        transition={{
          duration: 0.1,
          ease: "easeOut",
        }}
      />

      {/* Microphone icon in center */}
      <div className="absolute inset-0 flex items-center justify-center z-10">
        <Mic className="w-4 h-4 text-white" />
      </div>
    </motion.div>
  );
};

export default VoiceRecordingIndicator;
