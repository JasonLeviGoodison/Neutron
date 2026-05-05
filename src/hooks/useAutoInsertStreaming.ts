import { useEffect, useRef, useState } from "react";
import { insertIntoFocused, insertRichTextEditor } from "../lib/tabInsert";
import { isRichTextEditorTarget } from "../lib/richEditorDetection";
import { computeDeltaFromMarkdown } from "../lib/streamInsert";
import { ModelPreset, useAgent } from "../contexts/AgentContext";
import { useApp } from "../contexts/AppContext";
import { useRunningApps } from "../contexts/RunningAppContext";

interface UseAutoInsertStreamingReturn {
  enabledAutoInsert: boolean;
  setEnabledAutoInsert: (enabled: boolean) => void;
  resetAutoInsert: () => void;
}

export function useAutoInsertStreaming(): UseAutoInsertStreamingReturn {
  const { isStreamingContent, streamingContent, modelPresetRef } = useAgent();
  const { frontmost } = useRunningApps();
  const fullContentRef = useRef<string>("");

  const { isSidebarVisible } = useApp();

  const allowAutoInsertRef = useRef<boolean>(false);

  const chunkOrderingRef = useRef<Map<number, string>>(new Map());
  const nextOrderRef = useRef<number>(0);
  const lastInsertedOrderRef = useRef<number>(-1);
  const lastInsertTimeRef = useRef<number>(0);
  const graceUntilRef = useRef<number | null>(null);
  const prevIsStreamingRef = useRef<boolean>(false); // Previous streaming state
  const isFlushingRef = useRef<boolean>(false);

  const [enabledAutoInsert, setEnabledAutoInsert] = useState<boolean>(false);

  const resetAutoInsert = () => {
    // Clear all state and refs
    fullContentRef.current = "";
    chunkOrderingRef.current.clear();
    nextOrderRef.current = 0;
    lastInsertedOrderRef.current = -1;
    lastInsertTimeRef.current = 0;
    graceUntilRef.current = null;
    allowAutoInsertRef.current = false;
    prevIsStreamingRef.current = false;
    isFlushingRef.current = false;
    setEnabledAutoInsert(false);
    modelPresetRef.current = ModelPreset.smart;
  };

  // Buffer new chunks as markdown grows; do not insert immediately
  useEffect(() => {
    const { delta } = computeDeltaFromMarkdown(fullContentRef.current, streamingContent);
    if (!delta) return;

    fullContentRef.current = `${fullContentRef.current}${delta}`;
    const order = nextOrderRef.current++;
    chunkOrderingRef.current.set(order, delta);
  }, [streamingContent]);

  useEffect(() => {
    if (isStreamingContent && !prevIsStreamingRef.current) {
      fullContentRef.current = "";
      chunkOrderingRef.current.clear();
      nextOrderRef.current = 0;
      lastInsertedOrderRef.current = -1;
      lastInsertTimeRef.current = 0;
      graceUntilRef.current = null;

      allowAutoInsertRef.current = enabledAutoInsert;
    }

    if (isStreamingContent) {
      graceUntilRef.current = null;
      prevIsStreamingRef.current = true;
      return;
    }
    prevIsStreamingRef.current = false;
  }, [isStreamingContent, enabledAutoInsert]);

  useEffect(() => {
    const tick = async () => {
      if (!allowAutoInsertRef.current) {
        return;
      }

      if (isSidebarVisible) {
        return;
      }

      if (!isStreamingContent) {
        const isQueueEmpty = chunkOrderingRef.current.size === 0;
        if (isQueueEmpty) {
          if (graceUntilRef.current === null) {
            graceUntilRef.current = Date.now() + 2000;
          } else if (Date.now() > graceUntilRef.current) {
            chunkOrderingRef.current.clear();
            nextOrderRef.current = 0;
            lastInsertedOrderRef.current = -1;
            lastInsertTimeRef.current = 0;
            graceUntilRef.current = null;
            allowAutoInsertRef.current = false;
            setEnabledAutoInsert(false);
            modelPresetRef.current = ModelPreset.smart;
            return;
          }
        } else if (graceUntilRef.current !== null) {
          graceUntilRef.current = null;
        }
      }

      const now = Date.now();
      const elapsed = now - lastInsertTimeRef.current;
      const hasNeverInserted = lastInsertTimeRef.current === 0;

      if (!hasNeverInserted && elapsed < 150) {
        return;
      }

      const startOrder = lastInsertedOrderRef.current + 1;
      if (!chunkOrderingRef.current.has(startOrder)) {
        return;
      }

      let combined = "";
      let currentOrder = startOrder;
      while (chunkOrderingRef.current.has(currentOrder)) {
        const chunk = chunkOrderingRef.current.get(currentOrder)!;
        combined += chunk;
        chunkOrderingRef.current.delete(currentOrder);
        currentOrder += 1;
      }

      if (combined.length === 0) return;

      if (isFlushingRef.current) return;
      isFlushingRef.current = true;
      try {
        const isRich = isRichTextEditorTarget(frontmost);
        if (isRich) {
          await insertRichTextEditor(combined);
        } else {
          await insertIntoFocused(combined);
        }
        lastInsertedOrderRef.current = currentOrder - 1;
        lastInsertTimeRef.current = Date.now();
      } catch (e) {
        // Re-queue combined at the original start order to retry
        // Clear any fragments we already deleted in this batch by inserting as one chunk
        chunkOrderingRef.current.set(startOrder, combined);
      } finally {
        isFlushingRef.current = false;
      }
    };

    // Faster polling for lower latency
    const intervalId = setInterval(() => void tick(), 35);
    return () => clearInterval(intervalId);
  }, [isStreamingContent, isSidebarVisible]);

  return { enabledAutoInsert, setEnabledAutoInsert, resetAutoInsert };
}

export default useAutoInsertStreaming;
