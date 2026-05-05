import { app } from "electron";
import * as fs from "fs/promises";
import * as path from "path";
import log from "electron-log";

// Path for token storage with encrypted values
const userDataPath = app.getPath("userData");
const tokenPath = path.join(userDataPath, "tokens.json");
const onboardingPath = path.join(userDataPath, "onboarding.json");
const windowStatePath = path.join(userDataPath, "window-state.json");
const settingsPath = path.join(userDataPath, "settings.json");

// Ensure token file exists
async function ensureTokenFileExists() {
  try {
    await fs.access(tokenPath);
  } catch {
    try {
      await fs.writeFile(tokenPath, JSON.stringify({}), "utf8");
    } catch (error) {
      log.error("Failed to create token file:", error);
      throw new Error(`Failed to create token file: ${error}`);
    }
  }
}

// Store a token using a simple JSON file (no OS keychain to avoid prompts)
export async function storeToken(name: string, token: string): Promise<void> {
  try {
    log.info("storeToken: Storing token:", name);

    // Load existing tokens
    await ensureTokenFileExists();
    let tokens: Record<string, string> = {};
    try {
      const data = await fs.readFile(tokenPath, "utf8");
      tokens = JSON.parse(data);
    } catch {
      tokens = {};
    }

    // Store the token in plaintext in the app's user data directory
    tokens[name] = token;

    // Save back to file
    await fs.writeFile(tokenPath, JSON.stringify(tokens), "utf8");

    log.info("storeToken: Token stored to disk");
  } catch (error) {
    log.error("Failed to store token:", error);
    throw new Error(`Failed to store token: ${error}`);
  }
}

export async function retrieveToken(name: string): Promise<string | null> {
  try {
    log.info("retrieveToken: Retrieving token:", name);

    await ensureTokenFileExists();
    const data = await fs.readFile(tokenPath, "utf8");
    const tokens = JSON.parse(data);

    const stored = tokens[name];
    if (!stored) {
      log.info("retrieveToken: Token not found");
      return null;
    }

    return stored;
  } catch (error) {
    log.info("retrieveToken: Failed to retrieve token", error);
    return null;
  }
}

// Clear all stored tokens
export async function clearToken(): Promise<boolean> {
  try {
    await fs.unlink(tokenPath);
    log.info("clearToken: All tokens cleared from secure storage");
    return true;
  } catch (error) {
    log.info("clearToken: Token file missing, nothing to clear", error);
    return false;
  }
}

export async function getRefreshToken(): Promise<string | null> {
  return await retrieveToken("refresh");
}

export async function getAccessToken(): Promise<string | null> {
  return await retrieveToken("access");
}

// -------------------- Onboarding Storage --------------------

interface OnboardingProfile {
  fullName: string;
  work: string;
}

interface OnboardingState {
  profile?: OnboardingProfile;
  completed?: boolean;
  completedAt?: string;
}

async function ensureOnboardingFileExists() {
  try {
    await fs.access(onboardingPath);
  } catch {
    try {
      const initial: OnboardingState = { completed: false };
      await fs.writeFile(onboardingPath, JSON.stringify(initial), "utf8");
    } catch (error) {
      log.error("Failed to create onboarding file:", error);
      throw new Error(`Failed to create onboarding file: ${error}`);
    }
  }
}

async function readOnboardingState(): Promise<OnboardingState> {
  try {
    await ensureOnboardingFileExists();
    const data = await fs.readFile(onboardingPath, "utf8");
    return JSON.parse(data || "{}");
  } catch (error) {
    log.warn("Failed to read onboarding state, using defaults:", error);
    return { completed: false };
  }
}

async function writeOnboardingState(state: OnboardingState): Promise<void> {
  await fs.writeFile(onboardingPath, JSON.stringify(state), "utf8");
}

export async function saveOnboardingProfile(profile: OnboardingProfile): Promise<void> {
  const state = await readOnboardingState();
  state.profile = profile;
  await writeOnboardingState(state);
}

export async function getOnboardingProfile(): Promise<OnboardingProfile | null> {
  const state = await readOnboardingState();
  return state.profile || null;
}

export async function isOnboardingComplete(): Promise<boolean> {
  const state = await readOnboardingState();
  return !!state.completed;
}

export async function markOnboardingComplete(): Promise<void> {
  const state = await readOnboardingState();
  state.completed = true;
  state.completedAt = new Date().toISOString();
  await writeOnboardingState(state);
}

interface WindowState {
  lastScreenId?: number | null;
}

async function ensureWindowStateFileExists() {
  try {
    await fs.access(windowStatePath);
  } catch {
    try {
      const initial: WindowState = { lastScreenId: null };
      await fs.writeFile(windowStatePath, JSON.stringify(initial), "utf8");
    } catch (error) {
      log.error("Failed to create window-state file:", error);
      throw new Error(`Failed to create window-state file: ${error}`);
    }
  }
}

async function readWindowState(): Promise<WindowState> {
  try {
    await ensureWindowStateFileExists();
    const data = await fs.readFile(windowStatePath, "utf8");
    return JSON.parse(data || "{}");
  } catch (error) {
    log.warn("Failed to read window state, using defaults:", error);
    return { lastScreenId: null };
  }
}

async function writeWindowState(state: WindowState): Promise<void> {
  await fs.writeFile(windowStatePath, JSON.stringify(state), "utf8");
}

export async function getLastScreenId(): Promise<number | null> {
  const state = await readWindowState();
  return typeof state.lastScreenId === "number" ? state.lastScreenId : null;
}

export async function setLastScreenId(id: number | null): Promise<void> {
  const state = await readWindowState();
  state.lastScreenId = id ?? null;
  await writeWindowState(state);
}

// -------------------- App Settings --------------------

interface AppSettings {
  autoIndexingEnabled?: boolean;
}

async function ensureSettingsFileExists() {
  try {
    await fs.access(settingsPath);
  } catch {
    try {
      const initial: AppSettings = { autoIndexingEnabled: false };
      await fs.writeFile(settingsPath, JSON.stringify(initial), "utf8");
    } catch (error) {
      log.error("Failed to create settings file:", error);
      throw new Error(`Failed to create settings file: ${error}`);
    }
  }
}

async function readSettings(): Promise<AppSettings> {
  try {
    await ensureSettingsFileExists();
    const data = await fs.readFile(settingsPath, "utf8");
    return JSON.parse(data || "{}");
  } catch (error) {
    log.warn("Failed to read settings, using defaults:", error);
    return { autoIndexingEnabled: false };
  }
}

async function writeSettings(settings: AppSettings): Promise<void> {
  await fs.writeFile(settingsPath, JSON.stringify(settings), "utf8");
}

export async function getAutoIndexingEnabled(): Promise<boolean> {
  const settings = await readSettings();
  return settings.autoIndexingEnabled === true;
}

export async function setAutoIndexingEnabledSetting(enabled: boolean): Promise<void> {
  const settings = await readSettings();
  settings.autoIndexingEnabled = !!enabled;
  await writeSettings(settings);
}
