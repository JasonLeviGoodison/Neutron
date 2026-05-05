import React, { useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import { eventCodeToMacKeyCode, macKeyCodeToName } from "../key-modifiers/mac";
import { useApp } from "../contexts/AppContext";
import {
  defaultGlobalShortcuts,
  humanizeAccelerator,
  loadGlobalShortcuts,
  registerGlobalShortcuts,
  saveGlobalShortcuts,
  unregisterGlobalShortcuts,
} from "../lib/shortcuts";

type ShortcutConfig = {
  action: string;
  keyCodes: number[];
  requiresCmd: boolean;
  requiresShift: boolean;
  requiresFn: boolean;
};

interface KeyboardSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const getDefaultShortcuts = (isWindows: boolean): ShortcutConfig[] => {
  if (isWindows) {
    return [
      {
        action: "voice-normal-hold",
        keyCodes: [62],
        requiresCmd: false,
        requiresShift: false,
        requiresFn: false,
      },
      {
        action: "voice-autoinsert-hold",
        keyCodes: [58],
        requiresCmd: false,
        requiresShift: false,
        requiresFn: false,
      },
    ];
  }
  return [
    {
      action: "voice-normal-hold",
      keyCodes: [61],
      requiresCmd: false,
      requiresShift: false,
      requiresFn: false,
    },
    {
      action: "voice-autoinsert-hold",
      keyCodes: [],
      requiresCmd: false,
      requiresShift: false,
      requiresFn: true,
    },
  ];
};

const KeyboardSettingsModal: React.FC<KeyboardSettingsModalProps> = ({ isOpen, onClose }) => {
  const { isWindows } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shortcuts, setShortcuts] = useState<ShortcutConfig[]>(getDefaultShortcuts(!!isWindows));
  const [editing, setEditing] = useState<number | null>(null);
  const [captured, setCaptured] = useState<ShortcutConfig | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [globalShortcuts, setGlobalShortcuts] = useState<Record<string, string>>(
    defaultGlobalShortcuts(!!isWindows)
  );
  const globalShortcutsRef = useRef<Record<string, string>>(defaultGlobalShortcuts(!!isWindows));
  const [editingGlobal, setEditingGlobal] = useState<string | null>(null);
  const [capturedAccel, setCapturedAccel] = useState<string | null>(null);
  const [globalCaptureError, setGlobalCaptureError] = useState<string | null>(null);

  const updateGlobalShortcuts = (
    updater: (prev: Record<string, string>) => Record<string, string>
  ) => {
    setGlobalShortcuts((prev) => {
      const next = updater(prev);
      globalShortcutsRef.current = next;
      return next;
    });
  };

  useEffect(() => {
    globalShortcutsRef.current = globalShortcuts;
  }, [globalShortcuts]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const res = await window.electronAPI.getShortcuts();
        if (mounted && res.success) {
          const s = Array.isArray(res.shortcuts)
            ? (res.shortcuts as ShortcutConfig[])
            : getDefaultShortcuts(!!isWindows);
          setShortcuts(s);
        }
        const g = await loadGlobalShortcuts(!!isWindows);
        if (mounted) {
          setGlobalShortcuts(g);
          globalShortcutsRef.current = g;
        }
      } catch (e) {
        setError("Failed to load shortcuts");
      } finally {
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (editing === null || captured) return;

    let lastModifierState = {
      shift: false,
      ctrl: false,
      alt: false,
      meta: false,
      fn: false,
    };

    const checkModifierChange = (e: KeyboardEvent, isFnKey: boolean) => {
      const currentState = {
        shift: e.shiftKey,
        ctrl: e.ctrlKey,
        alt: e.altKey,
        meta: e.metaKey,
        fn: (e as any).getModifierState?.("Fn") || false || isFnKey,
      };

      const shift = currentState.shift && !lastModifierState.shift;
      const ctrl = currentState.ctrl && !lastModifierState.ctrl;
      const alt = currentState.alt && !lastModifierState.alt;
      const meta = currentState.meta && !lastModifierState.meta;
      const fn = currentState.fn && !lastModifierState.fn;

      lastModifierState = currentState;

      if (fn && !shift && !ctrl && !alt && !meta) {
        setCaptured({
          action: shortcuts[editing].action,
          keyCodes: [],
          requiresCmd: false,
          requiresShift: false,
          requiresFn: true,
        });
        return true;
      }

      if (shift && !ctrl && !alt && !meta && !fn) {
        setCaptureError(
          "Shift-only shortcuts are not supported. Try Shift+[key] or use Option, Ctrl, or Fn."
        );
        return true;
      }

      if (meta && !shift && !ctrl && !alt && !fn) {
        setCaptureError(
          "Cmd-only shortcuts are not supported. Try Cmd+[key] or use Option, Ctrl, or Fn."
        );
        return true;
      }

      if (ctrl && !shift && !alt && !meta && !fn) {
        const keyCode = e.code === "ControlLeft" ? 59 : 62;
        setCaptured({
          action: shortcuts[editing].action,
          keyCodes: [keyCode],
          requiresCmd: false,
          requiresShift: false,
          requiresFn: false,
        });
        return true;
      }

      if (alt && !shift && !ctrl && !meta && !fn) {
        const keyCode = e.code === "AltLeft" ? 58 : 61;
        setCaptured({
          action: shortcuts[editing].action,
          keyCodes: [keyCode],
          requiresCmd: false,
          requiresShift: false,
          requiresFn: false,
        });
        return true;
      }

      return false;
    };

    const fnListener = window.electronAPI.onKeyboardShortcutHold?.(
      (data: { action: string; state: string }) => {
        if (editing === null) return;
        if (data.action !== "__fn__" || data.state !== "keydown") return;
        setCaptureError(null);
        setCaptured({
          action: shortcuts[editing].action,
          keyCodes: [],
          requiresCmd: false,
          requiresShift: false,
          requiresFn: true,
        });
      }
    );

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const isFnKey = e.key === "Fn" || e.code === "Fn";

      if (checkModifierChange(e, isFnKey)) return;

      const requiresCmd = e.metaKey || e.ctrlKey;
      const requiresShift = e.shiftKey;
      const requiresFn = (e.getModifierState?.("Fn") ?? false) || isFnKey;

      if (["Shift", "Control", "Alt", "Meta", "Command", "CapsLock"].includes(e.key)) return;

      const isFnOnly = requiresFn && (isFnKey || !e.code);

      let macKeyCode: number | undefined;
      if (!isFnOnly) {
        macKeyCode = eventCodeToMacKeyCode[e.code];
        if (macKeyCode === undefined) {
          console.warn(`Unknown key code: ${e.code}`);
          return;
        }
      }

      setCaptureError(null);
      setCaptured({
        action: shortcuts[editing].action,
        keyCodes: isFnOnly ? [] : [macKeyCode!],
        requiresCmd,
        requiresShift,
        requiresFn,
      });
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      fnListener?.();
    };
  }, [editing, captured, shortcuts]);

  const confirmCaptured = () => {
    if (editing === null || !captured) return;
    setShortcuts((prev: ShortcutConfig[]) =>
      prev.map((s: ShortcutConfig, i: number) => (i === editing ? captured : s))
    );
    setEditing(null);
    setCaptured(null);
  };

  const tryAgain = () => {
    setCaptured(null);
    setCaptureError(null);
  };

  const save = async () => {
    try {
      setLoading(true);
      setError(null);
      await window.electronAPI.setShortcuts(shortcuts);
      const previous = await loadGlobalShortcuts(!!isWindows);
      await unregisterGlobalShortcuts(previous);
      await saveGlobalShortcuts(globalShortcuts);
      await registerGlobalShortcuts(globalShortcuts);
      onClose();
    } catch (e) {
      setError("Failed to save shortcuts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!editingGlobal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const parts: string[] = [];
      if (e.metaKey || e.ctrlKey) parts.push("CmdOrCtrl");
      if (e.shiftKey) parts.push("Shift");
      if (e.altKey) parts.push("Alt");
      let key = e.key;
      if (key.length === 1) key = key.toUpperCase();
      if (key === " ") key = "Space";
      if (key === "Escape") key = "Esc";
      if (key === "ArrowUp") key = "Up";
      if (key === "ArrowDown") key = "Down";
      if (key === "ArrowLeft") key = "Left";
      if (key === "ArrowRight") key = "Right";
      if (["Control", "Meta", "Shift", "Alt", "CapsLock"].includes(key)) return;
      parts.push(key);
      const accel = parts.join("+");
      const normalized = accel.toLowerCase();
      const conflict = Object.entries(globalShortcutsRef.current).find(
        ([action, value]) => action !== editingGlobal && value?.toLowerCase() === normalized
      );
      if (conflict) {
        setCapturedAccel(null);
        setGlobalCaptureError("Shortcut already in use. Choose another combination.");
        return;
      }
      setGlobalCaptureError(null);
      setCapturedAccel(accel);
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true } as any);
  }, [editingGlobal]);

  // Temporarily disable active global shortcuts during capture to avoid triggering actions
  useEffect(() => {
    if (!editingGlobal) {
      return;
    }

    const disable = async () => {
      try {
        await unregisterGlobalShortcuts(globalShortcutsRef.current);
      } catch {}
    };

    disable();

    return () => {
      (async () => {
        try {
          await registerGlobalShortcuts(globalShortcutsRef.current);
        } catch {}
      })();
    };
  }, [editingGlobal]);

  const displayShortcut = (cfg: ShortcutConfig) => {
    const parts: string[] = [];
    if (cfg.requiresCmd) parts.push("⌘");
    if (cfg.requiresShift) parts.push("⇧");
    if (cfg.requiresFn && cfg.keyCodes.length === 0) {
      parts.push("Fn");
    } else if (cfg.keyCodes[0] !== undefined) {
      const name = macKeyCodeToName[cfg.keyCodes[0]] || `Key ${cfg.keyCodes[0]}`;
      parts.push(name);
    }
    return parts.length ? parts.join(" + ") : "Not set";
  };

  const renderEntry = (cfg: ShortcutConfig, idx: number, label: string) => {
    return (
      <div
        key={cfg.action}
        className="rounded-lg border border-white/10 p-4 flex items-center justify-between"
      >
        <div className="flex flex-col gap-1">
          <div className="text-sm font-semibold text-white/90">{label}</div>
          <div className="text-xs text-white/50">{displayShortcut(cfg)}</div>
        </div>
        <button
          className="px-3 py-1.5 text-xs rounded-md bg-white/10 text-white hover:bg-white/20 transition"
          onClick={() => {
            setEditing(idx);
            setCaptured(null);
          }}
          disabled={loading}
        >
          Change
        </button>
      </div>
    );
  };

  const formatAccel = (accel: string) => humanizeAccelerator(accel, !!isWindows);
  const renderGlobalEntry = (action: string, label: string) => {
    return (
      <div
        key={action}
        className="rounded-lg border border-white/10 p-4 flex items-center justify-between"
      >
        <div className="flex flex-col gap-1">
          <div className="text-sm font-semibold text-white/90">{label}</div>
          <div className="text-xs text-white/50">{formatAccel(globalShortcuts[action])}</div>
        </div>
        <button
          className="px-3 py-1.5 text-xs rounded-md bg-white/10 text-white hover:bg-white/20 transition"
          onClick={() => {
            setEditingGlobal(action);
            setCapturedAccel(null);
            setGlobalCaptureError(null);
          }}
          disabled={loading}
        >
          Change
        </button>
      </div>
    );
  };

  return (
    <>
      <Modal isOpen={isOpen && editing === null} onClose={onClose} title="Keyboard Shortcuts">
        <div className="flex flex-col gap-4">
          {error && <div className="text-sm text-red-400">{error}</div>}
          {renderEntry(
            shortcuts[0],
            0,
            "Hold to voice chat / Tap to open text chat (Ask a question)"
          )}
          {renderEntry(shortcuts[1], 1, "Hold to insert (Auto Insert Into Application)")}
          <div className="h-px bg-white/10" />
          {renderGlobalEntry("new-chat", "New Chat")}
          {renderGlobalEntry("solve-selection", "Solve Selection")}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              className="px-4 py-2 rounded-md bg-zinc-700 text-white hover:bg-zinc-600"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
              onClick={save}
              disabled={loading}
            >
              Save
            </button>
          </div>
        </div>
      </Modal>

      {editing !== null && (
        <Modal
          isOpen={true}
          onClose={() => {
            setEditing(null);
            setCaptured(null);
            setCaptureError(null);
          }}
          title="Capture Shortcut"
        >
          <div className="flex flex-col gap-4 items-center py-4">
            {!captured && !captureError && (
              <div className="text-center">
                <p className="text-white/80 mb-2">
                  Press the key combination for{" "}
                  <span className="font-semibold">
                    {editing === 0 ? "Normal mode" : "Auto Insert mode"}
                  </span>
                </p>
                <p className="text-xs text-white/50">
                  {editing === 1
                    ? "Tip: Press Fn alone for Fn-only shortcut"
                    : "Try Option, Ctrl, Cmd, or other keys"}
                </p>
              </div>
            )}
            {captureError && (
              <>
                <div className="text-center">
                  <p className="text-red-400 mb-2">{captureError}</p>
                </div>
                <button
                  className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-500"
                  onClick={tryAgain}
                >
                  Try again
                </button>
              </>
            )}
            {captured && (
              <>
                <div className="flex items-center gap-2 px-4 py-2 rounded-md bg-white/5 border border-white/10">
                  {displayShortcut(captured)
                    .split(" + ")
                    .map((part, i, arr) => (
                      <React.Fragment key={i}>
                        <kbd className="px-2 py-1 text-sm bg-zinc-800/80 rounded border border-white/10">
                          {part}
                        </kbd>
                        {i < arr.length - 1 && <span className="text-white/50 text-xs">+</span>}
                      </React.Fragment>
                    ))}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    className="px-4 py-2 rounded-md bg-zinc-700 text-white hover:bg-zinc-600"
                    onClick={tryAgain}
                  >
                    Try again
                  </button>
                  <button
                    className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-500"
                    onClick={confirmCaptured}
                  >
                    Confirm
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {editingGlobal && (
        <Modal
          isOpen={true}
          onClose={() => {
            setEditingGlobal(null);
            setCapturedAccel(null);
            setGlobalCaptureError(null);
          }}
          title="Capture Shortcut"
        >
          <div className="flex flex-col gap-4 items-center py-4">
            <p className="text-white/80 mb-2">
              Press the key combination for{" "}
              {editingGlobal === "new-chat" ? "New Chat" : "Solve Selection"}
            </p>
            {globalCaptureError && (
              <div className="text-sm text-red-400 text-center">{globalCaptureError}</div>
            )}
            {capturedAccel ? (
              <>
                <div className="flex items-center gap-2 px-4 py-2 rounded-md bg-white/5 border border-white/10">
                  <span className="text-sm text-white/80">
                    {humanizeAccelerator(capturedAccel, !!isWindows)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    className="px-4 py-2 rounded-md bg-zinc-700 text-white hover:bg-zinc-600"
                    onClick={() => {
                      setCapturedAccel(null);
                      setGlobalCaptureError(null);
                    }}
                  >
                    Try again
                  </button>
                  <button
                    className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-500"
                    onClick={() => {
                      if (!editingGlobal || !capturedAccel) return;
                      updateGlobalShortcuts((prev) => ({
                        ...prev,
                        [editingGlobal]: capturedAccel,
                      }));
                      setEditingGlobal(null);
                      setCapturedAccel(null);
                      setGlobalCaptureError(null);
                    }}
                  >
                    Confirm
                  </button>
                </div>
              </>
            ) : null}
            {!capturedAccel && (
              <div className="text-xs text-white/50 text-center">
                Modifiers like Cmd, Ctrl, Shift, Alt are supported
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
};

export default KeyboardSettingsModal;
