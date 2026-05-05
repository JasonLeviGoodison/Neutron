import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { useScreen } from "./ScreenContext";
import { useAgent } from "./AgentContext";
import { cropBase64ToRegion, captureCurrentDisplay, SolveRegion } from "../lib/screenshot";
import { useKeyboard } from "./KeyboardContext";

type SolveState = "idle" | "selecting" | "preview";

interface SolveSelectionContextValue {
  state: SolveState;
  startSolveSelection: () => void;
  cancel: () => void;
}

const SolveSelectionContext = createContext<SolveSelectionContextValue | undefined>(undefined);

export const useSolveSelection = () => {
  const ctx = useContext(SolveSelectionContext);
  if (!ctx) throw new Error("useSolveSelection must be used within SolveSelectionProvider");
  return ctx;
};

interface ProviderProps {
  children: React.ReactNode;
}

export const SolveSelectionProvider: React.FC<ProviderProps> = ({ children }) => {
  const { setClickThroughEnabled } = useScreen();
  const { sendMessage } = useAgent();
  const { registerSolveHandler } = useKeyboard();

  const [state, setState] = useState<SolveState>("idle");
  const [region, setRegion] = useState<SolveRegion | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const viewportRef = useRef<{ width: number; height: number } | null>(null);

  const begin = useCallback(() => {
    viewportRef.current = { width: window.innerWidth, height: window.innerHeight };
    setClickThroughEnabled(false);
    setRegion(null);
    setPreviewDataUrl(null);
    setState("selecting");
  }, [setClickThroughEnabled]);

  useEffect(() => {
    registerSolveHandler(begin);
  }, [registerSolveHandler, begin]);

  const cancel = useCallback(() => {
    setState("idle");
    setRegion(null);
    setPreviewDataUrl(null);
    setClickThroughEnabled(true);
  }, [setClickThroughEnabled]);

  const onSelectionComplete = useCallback(async (r: SolveRegion) => {
    setRegion(r);
    const { base64 } = await captureCurrentDisplay();
    const viewport = viewportRef.current || {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    const cropped = await cropBase64ToRegion(base64, r, viewport);
    setPreviewDataUrl(cropped);
    setState("preview");
  }, []);

  const onConfirmSend = useCallback(() => {
    if (!previewDataUrl) return;
    const img = previewDataUrl;
    setState("idle");
    setRegion(null);
    setPreviewDataUrl(null);
    setClickThroughEnabled(true);
    void sendMessage("Solve this problem. Be as concise as possible.", [img]);
  }, [previewDataUrl, sendMessage, setClickThroughEnabled]);

  const onRetry = useCallback(() => {
    setRegion(null);
    setPreviewDataUrl(null);
    setState("selecting");
  }, []);

  const value = useMemo(
    () => ({ state, startSolveSelection: begin, cancel }),
    [state, begin, cancel]
  );

  return (
    <SolveSelectionContext.Provider value={value}>
      {children}
      {state !== "idle" ? (
        <ScreenSelectionLayer
          mode={state}
          onComplete={onSelectionComplete}
          onCancel={cancel}
          previewDataUrl={previewDataUrl}
          onConfirm={onConfirmSend}
          onRetry={onRetry}
        />
      ) : null}
    </SolveSelectionContext.Provider>
  );
};

interface ScreenSelectionLayerProps {
  mode: SolveState;
  onComplete: (region: SolveRegion) => void;
  onCancel: () => void;
  previewDataUrl: string | null;
  onConfirm: () => void;
  onRetry: () => void;
}

const ScreenSelectionLayer: React.FC<ScreenSelectionLayerProps> = ({
  mode,
  onComplete,
  onCancel,
  previewDataUrl,
  onConfirm,
  onRetry,
}) => {
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragEnd, setDragEnd] = useState<{ x: number; y: number } | null>(null);

  const rect = useMemo(() => {
    if (!dragStart || !dragEnd) return null;
    const x = Math.min(dragStart.x, dragEnd.x);
    const y = Math.min(dragStart.y, dragEnd.y);
    const width = Math.abs(dragEnd.x - dragStart.x);
    const height = Math.abs(dragEnd.y - dragStart.y);
    return { x, y, width, height } as SolveRegion;
  }, [dragStart, dragEnd]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (mode !== "selecting") return;
      if (e.button !== 0) return;
      setDragStart({ x: e.clientX, y: e.clientY });
      setDragEnd({ x: e.clientX, y: e.clientY });
      e.preventDefault();
      e.stopPropagation();
    },
    [mode]
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (mode !== "selecting") return;
      if (!dragStart) return;
      setDragEnd({ x: e.clientX, y: e.clientY });
      e.preventDefault();
      e.stopPropagation();
    },
    [mode, dragStart]
  );

  const onMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (mode !== "selecting") return;
      if (!dragStart) return;
      const end = { x: e.clientX, y: e.clientY };
      setDragEnd(end);
      const r = {
        x: Math.min(dragStart.x, end.x),
        y: Math.min(dragStart.y, end.y),
        width: Math.abs(end.x - dragStart.x),
        height: Math.abs(end.y - dragStart.y),
      } as SolveRegion;
      if (r.width > 0 && r.height > 0) onComplete(r);
      e.preventDefault();
      e.stopPropagation();
    },
    [mode, dragStart, onComplete]
  );

  return (
    <div className="fixed inset-0 z-[100000]" style={{ pointerEvents: "auto" }}>
      <KeyCapture onEscape={onCancel} />
      {mode === "selecting" ? (
        <div
          className="absolute inset-0"
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          style={{ cursor: "crosshair", backgroundColor: "rgba(0,0,0,0.15)" }}
          data-overlay-interactive-important
        >
          {rect ? (
            <div
              className="absolute border-2 border-white/90"
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.width,
                height: rect.height,
                boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)",
              }}
            />
          ) : null}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 text-white text-sm px-3 py-1.5 rounded-full bg-black/50">
            Drag to select an area. Esc to cancel.
          </div>
          <button
            className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-white text-black text-sm shadow"
            onClick={onCancel}
            title="Cancel"
          >
            Cancel
          </button>
        </div>
      ) : null}

      {mode === "preview" && previewDataUrl ? (
        <div className="absolute inset-0" data-overlay-interactive-important>
          <div className="absolute inset-0 bg-black/40" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl p-3 w-[360px] max-w-[90vw]">
            <img
              src={previewDataUrl}
              alt="Selection preview"
              className="w-full h-auto rounded-md"
            />
            <div className="flex items-center justify-end gap-2 mt-3">
              <button
                className="px-3 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-900"
                onClick={onRetry}
                title="Retry"
              >
                Retry
              </button>
              <button
                className="px-3 py-1.5 rounded-md bg-black text-white hover:bg-black/90"
                onClick={onConfirm}
                title="Send"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

const KeyCapture: React.FC<{ onEscape: () => void }> = ({ onEscape }) => {
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onEscape]);
  return null;
};
