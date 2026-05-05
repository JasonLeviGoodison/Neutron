import React from "react";
import { motion } from "framer-motion";
import { Loader2, CircleCheck } from "lucide-react";
import { Suggestion, SuggestionType } from "../lib/suggestion-rules";
import ShortcutBadge from "./ShortcutBadge";

type SuggestionBubbleProps = {
  suggestion: Suggestion;
  isTarget: boolean;
  isWindows: boolean;
  isTabActive: boolean;
  phase: "idle" | "generating" | "generated" | "inserted";
  onClick: (e: React.MouseEvent) => void;
};

const SuggestionBubble: React.FC<SuggestionBubbleProps> = ({
  suggestion,
  isTarget,
  isWindows,
  isTabActive,
  phase,
  onClick,
}) => {
  const renderContent = () => {
    if (isTarget && phase === "generating") {
      return (
        <>
          <div className="flex-shrink-0 w-3.5 h-3.5 rounded-full bg-blue-100 flex items-center justify-center">
            <Loader2 size={9} className="text-blue-600 animate-spin" />
          </div>
          <span className="text-blue-700 text-[12px]">Generating...</span>
        </>
      );
    }
    // Only show Inserted! for tab-to-generate flows; autoSend does not show inserted
    if (
      isTarget &&
      suggestion.type === SuggestionType.tabToGenerate &&
      (phase === "inserted" || (phase === "generated" && !isTabActive))
    ) {
      return (
        <>
          <div className="flex-shrink-0 w-3.5 h-3.5 rounded-full bg-emerald-100 flex items-center justify-center">
            <CircleCheck size={9} className="text-emerald-600" />
          </div>
          <span className="text-emerald-700 text-[12px]">Inserted!</span>
        </>
      );
    }
    if (
      isTarget &&
      phase === "generated" &&
      isTabActive &&
      suggestion.type === SuggestionType.tabToGenerate
    ) {
      return <span className="text-[12px]">Insert</span>;
    }
    return <span className="truncate text-[12px]">{suggestion.label}</span>;
  };

  return (
    <motion.div
      className="relative w-full"
      initial={{ opacity: 0, scale: 0.8, x: 20, y: 10 }}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, x: 20, y: 10 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      data-overlay-interactive
    >
      <motion.button
        onClick={onClick}
        className="group relative bg-white/95 hover:bg-white text-gray-800 px-3 py-2 rounded-xl rounded-br-md shadow-md hover:shadow-lg border border-gray-200/60 hover:border-gray-300/80 transition-all duration-150 text-[12px] font-medium w-full min-w-[150px]"
        title={suggestion.tooltip}
        whileHover={{ scale: 1.01, y: -1 }}
        whileTap={{ scale: 0.98 }}
        data-overlay-interactive
      >
        <ShortcutBadge suggestion={suggestion} isTabActive={isTabActive} isWindows={isWindows} />
        <div className="flex items-center gap-2">{renderContent()}</div>
      </motion.button>
    </motion.div>
  );
};

export default SuggestionBubble;
