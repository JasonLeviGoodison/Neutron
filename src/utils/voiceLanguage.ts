import { VOICE_LANGUAGE_OPTIONS, VoiceLanguage } from "../../shared/types/voice";

const VOICE_LANGUAGE_LABELS: Record<VoiceLanguage, string> = {
  auto: "Auto Detect",
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  tr: "Turkish",
};

export const VOICE_LANGUAGE_CHOICES = VOICE_LANGUAGE_OPTIONS.map((value) => ({
  value,
  label: VOICE_LANGUAGE_LABELS[value],
}));

export function isVoiceLanguage(value: unknown): value is VoiceLanguage {
  return typeof value === "string" && VOICE_LANGUAGE_OPTIONS.includes(value as VoiceLanguage);
}

export function toDeepgramLanguageParam(language: VoiceLanguage): string {
  return language === "auto" ? "multi" : language;
}
