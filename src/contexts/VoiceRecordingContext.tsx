import React, { createContext, useContext, ReactNode, useState } from "react";
import { useDeepgram } from "../hooks/useDeepgram";
import { useAgent } from "./AgentContext";
import { ModelPreset } from "./AgentContext";
import DatadogLogger from "../lib/logger";
import { useAutoInsertStreaming } from "../hooks/useAutoInsertStreaming";
import { useApp } from "./AppContext";
import { usePostHog } from "../lib/analytics";

type VoiceRecordingMode = "normal" | "autoInsert";

interface VoiceRecordingContextType {
  isRecording: boolean;
  isTranscribing: boolean;
  audioLevel: number;
  recordingTimeLeft: number;
  error: string | null;
  startVoiceRecording: (mode?: VoiceRecordingMode) => Promise<void>;
  stopVoiceRecording: () => Promise<void>;
  cancelRecording: () => void;
}

export const VoiceRecordingContext = createContext<VoiceRecordingContextType | undefined>(
  undefined
);

export const useVoiceRecordingContext = () => {
  const context = useContext(VoiceRecordingContext);
  if (!context) {
    throw new Error("useVoiceRecordingContext must be used within VoiceRecordingProvider");
  }
  return context;
};

interface VoiceRecordingProviderProps {
  children: ReactNode;
}

export const VoiceRecordingProvider: React.FC<VoiceRecordingProviderProps> = ({ children }) => {
  const {
    isStreaming,
    isFinalizing,
    recordingTimeLeft,
    audioLevel,
    start: startStreaming,
    stop: stopStreaming,
    finalize,
    prefetchToken,
  } = useDeepgram();

  const { setSidebarVisible } = useApp();
  const posthog = usePostHog();

  const { sendMessage, modelPresetRef } = useAgent();
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recordingMode, setRecordingMode] = useState<VoiceRecordingMode>("normal");
  const { setEnabledAutoInsert } = useAutoInsertStreaming();
  const [uiRecording, setUiRecording] = useState(false);

  React.useEffect(() => {
    prefetchToken();
  }, [prefetchToken]);

  const startVoiceRecording = async (mode: VoiceRecordingMode = "normal") => {
    setError(null);
    setRecordingMode(mode);
    await startStreaming();
    setUiRecording(true);
    DatadogLogger.info(`Voice recording started in ${mode} mode`);
  };

  const stopVoiceRecording = async () => {
    setUiRecording(false);
    let text = "";
    try {
      DatadogLogger.info("VoiceContext: finalize begin");
      text = await finalize();
      DatadogLogger.info(`VoiceContext: finalize done, len=${text.length}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Finalization failed";
      setError(message);
      DatadogLogger.error(`VoiceContext: finalize error: ${message}`);
      return;
    } finally {
      stopStreaming();
    }

    if (!text) return;

    posthog?.capture("voice_transcribe_success", {
      durationMs: (90 - recordingTimeLeft) * 1000,
      mode: recordingMode,
    });

    if (recordingMode === "autoInsert") {
      setEnabledAutoInsert(true);
      modelPresetRef.current = ModelPreset.quick;
      await sendMessage(text + "\n\nPlease respond with just a code block and no other text.");
    } else {
      setSidebarVisible(true);
      modelPresetRef.current = ModelPreset.quick;
      await sendMessage(text);
    }
  };

  const cancelRecording = () => {
    stopStreaming();
    setError(null);
    setIsTranscribing(false);
    setUiRecording(false);
  };

  React.useEffect(() => {
    setIsTranscribing(isStreaming || isFinalizing);
  }, [isStreaming, isFinalizing]);

  const value: VoiceRecordingContextType = {
    isRecording: uiRecording,
    isTranscribing,
    audioLevel,
    recordingTimeLeft,
    error,
    startVoiceRecording,
    stopVoiceRecording,
    cancelRecording,
  };

  return <VoiceRecordingContext.Provider value={value}>{children}</VoiceRecordingContext.Provider>;

  // Note: We intentionally do not return modal here as the provider must return a single element
};
