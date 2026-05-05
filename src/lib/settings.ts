import { AIProvider } from "../requests/types";
import {
  SETTINGS_KEYS,
  type InternalSettingsShape,
  type SidebarToggleDisplayMode,
} from "../../shared/types/settings";

export type Settings = {
  modelPreset: AIProvider;
  // runtime-enforced to Anthropic|OpenAI
  cuModelPreset: AIProvider;
};

const DEFAULT_SETTINGS: Settings = {
  modelPreset: AIProvider.Anthropic,
  cuModelPreset: AIProvider.Anthropic,
};

function coerceStandardProvider(value: unknown): AIProvider {
  return value === AIProvider.OpenAI || value === AIProvider.Gemini
    ? (value as AIProvider)
    : AIProvider.Anthropic;
}

function coerceCuProvider(value: unknown): AIProvider {
  return AIProvider.Anthropic;
}

async function get<K extends keyof InternalSettingsShape>(
  key: K
): Promise<InternalSettingsShape[K]> {
  try {
    const r = await window.electronAPI.getInternalSetting(key);
    return r?.value;
  } catch {
    return undefined;
  }
}

async function set<K extends keyof InternalSettingsShape>(
  key: K,
  value: InternalSettingsShape[K]
): Promise<void> {
  try {
    await window.electronAPI.setInternalSetting(key, value);
  } catch {}
}

export async function loadSettings(): Promise<Settings> {
  const [modelPresetRaw, cuModelPresetRaw] = await Promise.all([
    get(SETTINGS_KEYS.modelPreset),
    get(SETTINGS_KEYS.cuModelPreset),
  ]);
  if (cuModelPresetRaw === AIProvider.OpenAI) {
    await set(SETTINGS_KEYS.cuModelPreset, AIProvider.Anthropic);
  }
  return {
    modelPreset: coerceStandardProvider(modelPresetRaw),
    cuModelPreset: coerceCuProvider(cuModelPresetRaw),
  };
}

export async function ensureSettings(): Promise<Settings> {
  const current = await loadSettings();
  if (current.modelPreset == null)
    await set(SETTINGS_KEYS.modelPreset, DEFAULT_SETTINGS.modelPreset);
  if (current.cuModelPreset == null)
    await set(SETTINGS_KEYS.cuModelPreset, DEFAULT_SETTINGS.cuModelPreset);
  return {
    modelPreset: current.modelPreset ?? DEFAULT_SETTINGS.modelPreset,
    cuModelPreset: current.cuModelPreset ?? DEFAULT_SETTINGS.cuModelPreset,
  };
}

export async function saveSettings(partial: Partial<Settings>): Promise<void> {
  const tasks: Promise<void>[] = [];
  if (partial.modelPreset !== undefined) {
    tasks.push(set(SETTINGS_KEYS.modelPreset, coerceStandardProvider(partial.modelPreset)));
  }
  if (partial.cuModelPreset !== undefined) {
    tasks.push(set(SETTINGS_KEYS.cuModelPreset, coerceCuProvider(partial.cuModelPreset)));
  }
  await Promise.all(tasks);
}

export type SettingsUpdate = (updates: Settings) => void;

export function initializeSettings(onUpdate: SettingsUpdate): () => void {
  let active = true;
  loadSettings().then((settings) => {
    if (active) {
      onUpdate(settings);
    }
  });
  return () => {
    active = false;
  };
}

export function updateProvider(
  provider: AIProvider,
  computerUseEnabled: boolean,
  setModelPreset: (p: AIProvider) => void,
  setCuModelPreset: (p: AIProvider) => void
): void {
  if (computerUseEnabled) {
    const coerced = coerceCuProvider(provider);
    setCuModelPreset(coerced);
    saveSettings({ cuModelPreset: coerced });
  } else {
    const coerced = coerceStandardProvider(provider);
    setModelPreset(coerced);
    saveSettings({ modelPreset: coerced });
  }
}

export async function getRainbowBackgroundEnabled(): Promise<boolean> {
  const value = await get(SETTINGS_KEYS.uiRainbowBackgroundEnabled);
  if (value === undefined) return true;
  return value !== false;
}

export async function setRainbowBackgroundEnabled(enabled: boolean): Promise<void> {
  await set(SETTINGS_KEYS.uiRainbowBackgroundEnabled, enabled);
}

export async function getScreenShareHidden(): Promise<boolean> {
  const value = await get(SETTINGS_KEYS.uiHideFromScreenShare);
  return value === true;
}

export async function setScreenShareHidden(enabled: boolean): Promise<void> {
  await set(SETTINGS_KEYS.uiHideFromScreenShare, enabled);
}

export async function getSidebarToggleDisplay(): Promise<SidebarToggleDisplayMode> {
  const value = await get(SETTINGS_KEYS.uiSidebarToggleDisplay);
  return value === "bar" ? "bar" : "icon";
}

export async function setSidebarToggleDisplay(mode: SidebarToggleDisplayMode): Promise<void> {
  await set(SETTINGS_KEYS.uiSidebarToggleDisplay, mode);
}
