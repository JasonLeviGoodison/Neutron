import { PreemptiveHelpCategory } from "./types";

export enum SuggestionType {
  autoSend = "auto-send",
  insertOnly = "insert-only",
  tabToGenerate = "tab-to-generate",
  notActionable = "not-actionable",
}

export interface Suggestion {
  id: string;
  label: string;
  icon: string;
  action: string;
  tooltip: string;
  instruction: string;
  type: SuggestionType;
  priority: number;
  onceKey?: string;
  requiresSettingKey?: string;
  shortcut?: string | string[];
}

export interface SuggestionRule {
  id: string;
  name: string;
  condition: (
    classification: PreemptiveHelpCategory,
    appName?: string,
    windowTitle?: string
  ) => boolean;
  suggestions: Suggestion[];
  maxSuggestions?: number;
}

export class SuggestionRuleEngine {
  private rules: SuggestionRule[];

  constructor(rules: SuggestionRule[] = []) {
    this.rules = rules;
  }

  getSuggestions(
    classification: PreemptiveHelpCategory,
    appName?: string,
    windowTitle?: string,
    maxSuggestions: number = 3
  ): Suggestion[] {
    const allSuggestions: Suggestion[] = [];
    // Add suggestions from other matching rules
    for (const rule of this.rules) {
      if (rule.condition(classification, appName, windowTitle)) {
        const ruleMaxSuggestions = rule.maxSuggestions ?? maxSuggestions;
        const ruleSuggestions = rule.suggestions
          .sort((a, b) => b.priority - a.priority)
          .slice(0, ruleMaxSuggestions);

        allSuggestions.push(...ruleSuggestions);
      }
    }

    return allSuggestions.sort((a, b) => b.priority - a.priority).slice(0, maxSuggestions);
  }

  addRule(rule: SuggestionRule): void {
    this.rules.push(rule);
  }

  removeRule(ruleId: string): void {
    this.rules = this.rules.filter((rule) => rule.id !== ruleId);
  }

  getRules(): SuggestionRule[] {
    return [...this.rules];
  }
}
