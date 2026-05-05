export type GlobalShortcutMap = Record<string, string>;

export const defaultGlobalShortcuts = (isWindows: boolean): GlobalShortcutMap => ({
  "new-chat": "CmdOrCtrl+N",
  "send-message": "CmdOrCtrl+Shift+Enter",
  "take-screenshot": "CmdOrCtrl+E",
  "quit-app": "CmdOrCtrl+Q",
  "solve-selection": "CmdOrCtrl+Shift+S",
});

export const humanizeAccelerator = (accel: string, isWindows: boolean): string => {
  if (!accel) return "Not set";
  const tokens = accel.split("+");
  const mapToken = (t: string) => {
    if (t === "CmdOrCtrl") return isWindows ? "Ctrl" : "⌘";
    if (t === "Cmd") return "⌘";
    if (t === "Ctrl") return "Ctrl";
    if (t === "Shift") return isWindows ? "Shift" : "⇧";
    if (t === "Alt" || t === "Option") return isWindows ? "Alt" : "⌥";
    if (t === "Esc" || t === "Escape") return "Esc";
    if (t === "Enter" || t === "Return") return isWindows ? "Enter" : "↩︎";
    if (t === "Up") return "↑";
    if (t === "Down") return "↓";
    if (t === "Left") return "←";
    if (t === "Right") return "→";
    if (t === "Space") return "Space";
    if (t.length === 1) return t.toUpperCase();
    return t;
  };
  const mapped = tokens.map(mapToken);
  return isWindows ? mapped.join("+") : mapped.join("");
};

export const loadGlobalShortcuts = async (isWindows: boolean): Promise<GlobalShortcutMap> => {
  try {
    const res = await window.electronAPI.getInternalSetting("shortcuts.global");
    const base = defaultGlobalShortcuts(isWindows);
    if (res && res.success && res.value && typeof res.value === "object") {
      return { ...base, ...(res.value as any) };
    }
    return base;
  } catch {
    return defaultGlobalShortcuts(isWindows);
  }
};

export const saveGlobalShortcuts = async (map: GlobalShortcutMap) => {
  await window.electronAPI.setInternalSetting("shortcuts.global", map);
};

export const registerGlobalShortcuts = async (map: GlobalShortcutMap) => {
  for (const [action, accel] of Object.entries(map)) {
    if (accel) await window.electronAPI.registerKeyboardShortcut(accel, action);
  }
};

export const unregisterGlobalShortcuts = async (map: GlobalShortcutMap) => {
  for (const accel of Object.values(map)) {
    if (accel) await window.electronAPI.unregisterKeyboardShortcut(accel);
  }
};
