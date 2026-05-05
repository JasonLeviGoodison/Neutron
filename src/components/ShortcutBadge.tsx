import React from "react";
import KeyboardShortcut from "./KeyboardShortcut";
import { Suggestion, SuggestionType } from "../lib/suggestion-rules";

type ShortcutBadgeProps = {
  suggestion: Suggestion;
  isTabActive: boolean;
  isWindows: boolean;
};

const ShortcutBadge: React.FC<ShortcutBadgeProps> = ({ suggestion, isTabActive, isWindows }) => {
  const hasExplicit = suggestion.shortcut !== undefined && suggestion.shortcut !== null;
  const explicitKeys: string[] | undefined = hasExplicit
    ? Array.isArray(suggestion.shortcut)
      ? suggestion.shortcut
      : [suggestion.shortcut]
    : undefined;

  const tabKeys: string[] | undefined =
    !hasExplicit &&
    (suggestion.type === SuggestionType.tabToGenerate ||
      suggestion.type === SuggestionType.autoSend) &&
    isTabActive
      ? ["2x Tab"]
      : undefined;

  const keys: string[] | undefined = explicitKeys || tabKeys;
  if (!keys) return null;
  return (
    <div className="absolute -top-0.5 -right-0.5 scale-75 opacity-75">
      <KeyboardShortcut keys={keys} isWindows={isWindows} />
    </div>
  );
};

export default ShortcutBadge;
