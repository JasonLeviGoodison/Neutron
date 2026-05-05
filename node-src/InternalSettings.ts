import { app } from "electron";
import * as fs from "fs/promises";
import * as path from "path";
import log from "electron-log";

import { AIProvider } from "../src/requests/types";
import { SETTINGS_KEYS, type InternalSettingsShape } from "../shared/types/settings";

const userDataPath = app.getPath("userData");
const internalSettingsPath = path.join(userDataPath, "internal-settings.json");

type InternalSettings = Record<string, unknown>;

function getDefaultInternalSettings(): InternalSettings {
  const isMac = process.platform === "darwin";
  return {
    [SETTINGS_KEYS.modelPreset]: AIProvider.Anthropic,
    [SETTINGS_KEYS.cuModelPreset]: AIProvider.OpenAI,
    [SETTINGS_KEYS.integrationsOSCalendarEnabled]: false,
    [SETTINGS_KEYS.integrationsOSRemindersEnabled]: isMac,
    [SETTINGS_KEYS.voiceLanguage]: "auto",
  };
}

async function ensureInternalSettingsFileExists() {
  try {
    await fs.access(internalSettingsPath);
  } catch {
    try {
      await fs.writeFile(internalSettingsPath, JSON.stringify({}), "utf8");
    } catch (error) {
      log.error("Failed to create internal-settings file:", error);
      throw new Error(`Failed to create internal-settings file: ${error}`);
    }
  }
}

async function readInternalSettings(): Promise<InternalSettings | null> {
  try {
    await ensureInternalSettingsFileExists();
    const data = await fs.readFile(internalSettingsPath, "utf8");
    return JSON.parse(data) as InternalSettings;
  } catch (error) {
    log.warn("Failed to read internal settings, using defaults:", error);
    return null;
  }
}

async function writeInternalSettings(settings: InternalSettings): Promise<void> {
  await fs.writeFile(internalSettingsPath, JSON.stringify(settings), "utf8");
}

export async function getInternalSetting<K extends keyof InternalSettingsShape>(
  key: K
): Promise<InternalSettingsShape[K] | null> {
  const settings = await readInternalSettings();
  return (settings?.[key] as InternalSettingsShape[K]) ?? null;
}

export async function setInternalSetting<K extends keyof InternalSettingsShape>(
  key: K,
  value: InternalSettingsShape[K]
): Promise<void> {
  const settings = (await readInternalSettings()) ?? {};
  settings[key] = value;
  await writeInternalSettings(settings);
}

export async function ensureInitialSettings(): Promise<void> {
  const settings = (await readInternalSettings()) ?? {};
  const defaults = getDefaultInternalSettings();
  let changed = false;
  for (const [key, value] of Object.entries(defaults)) {
    if ((settings as Record<string, unknown>)[key] == null) {
      (settings as Record<string, unknown>)[key] = value as unknown;
      changed = true;
    }
  }
  if (changed) await writeInternalSettings(settings as Record<string, unknown>);
}
