export enum TranscriptionProvider {
  Whisper = "whisper-1",
  Wispr = "wispr",
}

export const VOICE_LANGUAGE_OPTIONS = [
  "auto",
  "en",
  "es",
  "fr",
  "de",
  "it",
  "pt",
  "ja",
  "ko",
  "zh",
  "tr",
] as const;

export type VoiceLanguage = (typeof VOICE_LANGUAGE_OPTIONS)[number];
export interface TranscriptionResponse {
  success: boolean;
  text?: string;
  duration?: number;
  error?: string;
}
