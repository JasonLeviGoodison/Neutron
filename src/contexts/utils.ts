import { ModelPreset } from "./AgentContext";
import { AIProvider } from "../requests/types";

export function selectModelFor(
  provider: AIProvider,
  preset: ModelPreset,
  computerUseEnabled: boolean
): string {
  if (computerUseEnabled) {
    // Only Anthropic supports computer use
    return "claude-sonnet-4-5-20250929";
  }

  if (provider === AIProvider.Anthropic) {
    return preset === ModelPreset.quick
      ? "claude-haiku-4-5-20251001"
      : "claude-sonnet-4-5-20250929";
  }

  if (provider === AIProvider.OpenAI) {
    return preset === ModelPreset.quick ? "gpt-4o-mini" : "gpt-4o";
  }

  // Gemini via OpenAI-compatible endpoint
  return "gemini-2.0-flash";
}

export function defaultPresetProvider(_computerUseEnabled: boolean): AIProvider {
  return AIProvider.Anthropic;
}
