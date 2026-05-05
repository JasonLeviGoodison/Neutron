import { AIProvider } from "../../src/requests/types";
import { VoiceLanguage } from "./voice";

export const SETTINGS_KEYS = {
  modelPreset: "settings:modelPreset",
  cuModelPreset: "settings:cuModelPreset",
  integrationsOSCalendarEnabled: "integrations:osCalendar:enabled",
  integrationsOSRemindersEnabled: "integrations:osReminders:enabled",
  shortcutsHoldMac: "shortcuts.hold.mac",
  shortcutsHoldWin: "shortcuts.hold.win",
  uiRainbowBackgroundEnabled: "settings:ui:rainbowEnabled",
  uiHideFromScreenShare: "settings:ui:hideFromScreenShare",
  uiSidebarToggleDisplay: "settings:ui:sidebarToggleDisplay",
  voiceLanguage: "settings:voiceLanguage",
  claudeApiKey: "apiKeys:claude",
  openaiApiKey: "apiKeys:openai",
  deepgramApiKey: "apiKeys:deepgram",
} as const;

export type SidebarToggleDisplayMode = "icon" | "bar";

export type HoldShortcut = {
  action: string;
  keyCodes: number[];
  requiresCmd?: boolean;
  requiresShift?: boolean;
  requiresFn?: boolean;
};

export type InternalSettingsShape = {
  [SETTINGS_KEYS.modelPreset]?: AIProvider;
  [SETTINGS_KEYS.cuModelPreset]?: AIProvider;
  [SETTINGS_KEYS.integrationsOSCalendarEnabled]?: boolean;
  [SETTINGS_KEYS.integrationsOSRemindersEnabled]?: boolean;
  [SETTINGS_KEYS.shortcutsHoldMac]?: HoldShortcut[];
  [SETTINGS_KEYS.shortcutsHoldWin]?: HoldShortcut[];
  [SETTINGS_KEYS.uiRainbowBackgroundEnabled]?: boolean;
  [SETTINGS_KEYS.uiHideFromScreenShare]?: boolean;
  [SETTINGS_KEYS.uiSidebarToggleDisplay]?: SidebarToggleDisplayMode;
  [SETTINGS_KEYS.voiceLanguage]?: VoiceLanguage;
  [SETTINGS_KEYS.claudeApiKey]?: string;
  [SETTINGS_KEYS.openaiApiKey]?: string;
  [SETTINGS_KEYS.deepgramApiKey]?: string;
};

export type InternalSettingKey = keyof InternalSettingsShape;
