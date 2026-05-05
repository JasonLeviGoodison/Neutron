import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useScreenRecording } from "../hooks/useScreenRecording";
import { ClickTrackingData } from "../types/click-tracking";
import { useApp } from "./AppContext";

interface ScreenSource {
  id: string;
  name: string;
  thumbnail: string;
}

interface ScreenRecordingContextType {
  isRecording: boolean;
  recordedVideo: Blob | null;
  recordingTimeLeft: number | null;
  hasAudio: boolean;
  clickTrackingData: ClickTrackingData | null;
  startRecording: (screen?: ScreenSource) => Promise<void>;
  stopRecording: () => void;
  clearRecording: () => void;
  showCreateAgentModal: boolean;
  setShowCreateAgentModal: (show: boolean) => void;
  // Form state
  agentName: string;
  setAgentName: (name: string) => void;
  agentDescription: string;
  setAgentDescription: (description: string) => void;
  agentTextDescription: string;
  setAgentTextDescription: (textDescription: string) => void;
  selectedScreen: ScreenSource | null;
  setSelectedScreen: (screen: ScreenSource | null) => void;
  agentMode: "video" | "text";
  setAgentMode: (mode: "video" | "text") => void;
  clearFormState: () => void;
}

const ScreenRecordingContext = createContext<ScreenRecordingContextType | undefined>(undefined);

interface ScreenRecordingProviderProps {
  children: ReactNode;
}

export const ScreenRecordingProvider: React.FC<ScreenRecordingProviderProps> = ({ children }) => {
  const {
    isRecording,
    recordedVideo,
    recordingTimeLeft,
    hasAudio,
    clickTrackingData,
    startRecording: hookStartRecording,
    stopRecording: hookStopRecording,
    clearRecording: hookClearRecording,
  } = useScreenRecording();

  const { isSidebarVisible, toggleSidebar } = useApp();
  const [showCreateAgentModal, setShowCreateAgentModal] = useState(false);

  // Form state
  const [agentName, setAgentName] = useState("");
  const [agentDescription, setAgentDescription] = useState("");
  const [agentTextDescription, setAgentTextDescription] = useState("");
  const [selectedScreen, setSelectedScreen] = useState<ScreenSource | null>(null);
  const [agentMode, setAgentMode] = useState<"video" | "text">("video");

  const startRecording = async (screen?: ScreenSource) => {
    // Collapse sidebar when starting recording
    if (isSidebarVisible) {
      toggleSidebar();
    }
    await hookStartRecording(screen);
  };

  const stopRecording = () => {
    hookStopRecording();
  };

  const clearRecording = () => {
    hookClearRecording();
    setShowCreateAgentModal(false);
  };

  const clearFormState = () => {
    setAgentName("");
    setAgentDescription("");
    setAgentTextDescription("");
    setSelectedScreen(null);
    setAgentMode("video");
  };

  // Handle sidebar expansion and modal opening when recording stops
  useEffect(() => {
    if (!isRecording && recordedVideo && !isSidebarVisible) {
      // Expand sidebar and show create agent modal
      toggleSidebar();
      setTimeout(() => {
        setShowCreateAgentModal(true);
      }, 100); // Small delay to ensure sidebar is expanded
    }
  }, [isRecording, recordedVideo, isSidebarVisible, toggleSidebar]);

  const value: ScreenRecordingContextType = {
    isRecording,
    recordedVideo,
    recordingTimeLeft,
    hasAudio,
    clickTrackingData,
    startRecording,
    stopRecording,
    clearRecording,
    showCreateAgentModal,
    setShowCreateAgentModal,
    // Form state
    agentName,
    setAgentName,
    agentDescription,
    setAgentDescription,
    agentTextDescription,
    setAgentTextDescription,
    selectedScreen,
    setSelectedScreen,
    agentMode,
    setAgentMode,
    clearFormState,
  };

  return (
    <ScreenRecordingContext.Provider value={value}>{children}</ScreenRecordingContext.Provider>
  );
};

export const useScreenRecordingContext = (): ScreenRecordingContextType => {
  const context = useContext(ScreenRecordingContext);
  if (context === undefined) {
    throw new Error("useScreenRecordingContext must be used within a ScreenRecordingProvider");
  }
  return context;
};
