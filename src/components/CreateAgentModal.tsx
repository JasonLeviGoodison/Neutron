import React from "react";
import { X, Video, Type, Play } from "lucide-react";
import useCreateAgent from "../hooks/useCreateAgent";
import useVideoUpload from "../hooks/useVideoUpload";
import { useScreenRecordingContext } from "../contexts/ScreenRecordingContext";
import ScreenSelector from "./ScreenSelector";
import { CreateAgentWithVideoParamsRequest, CreateAgentWithTextParamsRequest } from "../types";

interface CreateAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordedVideo: Blob | null;
}

const CreateAgentModal: React.FC<CreateAgentModalProps> = ({ isOpen, onClose, recordedVideo }) => {
  const createAgent = useCreateAgent();
  const videoUpload = useVideoUpload();
  const {
    isRecording,
    startRecording,
    hasAudio,
    // Form state from context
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
    // Click tracking data
    clickTrackingData,
  } = useScreenRecordingContext();

  const handleStartRecording = async () => {
    console.log("handleStartRecording called, selectedScreen:", selectedScreen);
    if (selectedScreen) {
      try {
        console.log("Starting recording with screen:", selectedScreen);
        await startRecording(selectedScreen);
        console.log("Recording started successfully");
      } catch (error) {
        console.error("Error starting recording:", error);
        alert(error instanceof Error ? error.message : "Failed to start recording");
      }
    } else {
      alert("Please select a screen to record");
    }
  };

  const handleClose = () => {
    // Clear form state when closing modal
    clearFormState();
    onClose();
  };

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!agentName.trim()) {
      alert("Please enter an agent name");
      return;
    }

    if (agentMode === "video" && !recordedVideo) {
      alert("Please record a video to create the agent");
      return;
    }

    if (agentMode === "text" && !agentTextDescription.trim()) {
      alert("Please provide a text description to create the agent");
      return;
    }

    try {
      if (recordedVideo) {
        // Upload video to S3 and get the public URL
        const timestamp = Date.now();
        const extension = recordedVideo.type.includes("mp4") ? "mp4" : "webm";
        const filename = `agent-video-${timestamp}.${extension}`;
        const contentType = recordedVideo.type || `video/${extension}`;

        const videoUrl = await videoUpload.uploadVideo({
          file: recordedVideo,
          filename,
          contentType,
        });

        const agentRequest: CreateAgentWithVideoParamsRequest = {
          name: agentName.trim(),
          externalVideoLink: videoUrl,
          clickCoordinates: clickTrackingData,
          description: agentDescription.trim(),
        };

        await createAgent.mutate(agentRequest);
      } else {
        // For text-based agents
        const textAgentRequest: CreateAgentWithTextParamsRequest = {
          name: agentName.trim(),
          systemPrompt: agentTextDescription.trim(),
          description: agentDescription.trim(),
        };

        await createAgent.mutate(textAgentRequest);
      }

      // Clear form state and close modal on success
      clearFormState();
      onClose();
    } catch (error) {
      console.error("Failed to create agent:", error);
      alert("Failed to create agent. Please try again.");
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex z-[1100] p-8"
      onClick={handleClose}
      data-overlay-interactive
    >
      <div
        className="bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/80 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-6 pb-4 border-b border-zinc-700/60 flex flex-col bg-zinc-900/60 w-full ">
          <h3 className="text-white text-xl font-semibold tracking-tight mb-2 w-full text-left">
            Create New AI Agent
          </h3>
          <p className="text-zinc-400 text-sm">
            Record actions or provide instructions that you want the AI to learn and repeat
          </p>
          <button
            onClick={handleClose}
            className="absolute top-6 right-6 bg-transparent border border-white/10 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white p-2 flex items-center justify-center transition-all duration-200"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Common fields */}
          <div className="mb-6 pb-4 border-b border-zinc-700/60">
            <div className="mb-6">
              <label className="block mb-2 text-white font-semibold text-sm">Agent Name *</label>
              <input
                type="text"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="Enter agent name..."
                disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
                className="w-full px-3 py-3 bg-zinc-900/80 border border-zinc-700/60 rounded-lg text-white text-sm transition-colors duration-200 focus:outline-none focus:border-white/40 placeholder:text-zinc-500 disabled:opacity-50"
              />
            </div>

            <div className="mb-6">
              <label className="block mb-2 text-white font-semibold text-sm">
                Task (Recommended)
              </label>
              <textarea
                value={agentDescription}
                onChange={(e) => setAgentDescription(e.target.value)}
                placeholder="Describe what this agent does..."
                rows={2}
                disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
                className="w-full px-3 py-3 bg-zinc-900/80 border border-zinc-700/60 rounded-lg text-white text-sm transition-colors duration-200 focus:outline-none focus:border-white/40 placeholder:text-zinc-500 disabled:opacity-50 resize-none"
              />
            </div>
          </div>

          {/* Mode selector */}
          <div className="mb-6">
            <div className="flex gap-2 p-1 bg-zinc-900/60 rounded-lg border border-zinc-700/60">
              <button
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-md text-sm font-semibold cursor-pointer transition-all duration-200 ${
                  agentMode === "video"
                    ? "bg-white/10 text-white border border-white/20"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-700/40"
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                onClick={() => setAgentMode("video")}
                disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
              >
                <Video size={16} />
                Record a Video
              </button>
              <button
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-md text-sm font-semibold cursor-pointer transition-all duration-200 ${
                  agentMode === "text"
                    ? "bg-white/10 text-white border border-white/20"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-700/40"
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                onClick={() => setAgentMode("text")}
                disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
              >
                <Type size={16} />
                Explain in Text
              </button>
            </div>
          </div>

          {/* Content based on mode */}
          <div className="min-h-[300px]">
            {agentMode === "video" ? (
              <div className="h-full">
                {recordedVideo ? (
                  <div className="flex flex-col gap-3">
                    <div className="relative">
                      <video
                        controls
                        src={URL.createObjectURL(recordedVideo)}
                        className="w-full max-h-[150px] rounded-lg bg-zinc-700/60"
                      />
                      <div className="absolute top-2 right-2 flex flex-col gap-1">
                        {hasAudio ? (
                          <div className="flex items-center gap-1 bg-green-900/80 text-green-300 px-2 py-1 rounded text-xs font-medium">
                            🎤 Audio included
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 bg-yellow-900/80 text-yellow-300 px-2 py-1 rounded text-xs font-medium">
                            📹 Video only
                          </div>
                        )}
                        {clickTrackingData && clickTrackingData.events.length > 0 && (
                          <div className="flex items-center gap-1 bg-blue-900/80 text-blue-300 px-2 py-1 rounded text-xs font-medium">
                            📍 {clickTrackingData.events.length} clicks tracked
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={handleStartRecording}
                      className="mt-2 px-4 py-2 bg-transparent border border-white/20 rounded-md text-white cursor-pointer flex items-center gap-2 text-sm transition-all duration-200 hover:bg-white/10 hover:border-white/30 disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
                    >
                      <Video size={16} />
                      Record Again
                    </button>

                    {videoUpload.isUploading && (
                      <div className="mt-4 p-3 bg-zinc-900/80 border border-zinc-700/60 rounded-lg">
                        <div className="w-full h-1.5 bg-zinc-700/60 rounded-full overflow-hidden mb-2">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-300 to-cyan-600 rounded-full transition-all duration-300"
                            style={{ width: `${videoUpload.uploadProgress?.percentage || 0}%` }}
                          />
                        </div>
                        <div className="text-zinc-400 text-sm font-medium text-center">
                          Uploading video... {videoUpload.uploadProgress?.percentage || 0}%
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-4 h-full">
                    <div className="flex flex-col gap-2">
                      <label className="text-white font-semibold text-sm">Select Screen</label>
                      <ScreenSelector
                        selectedScreen={selectedScreen}
                        onScreenSelect={setSelectedScreen}
                        disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
                      />
                    </div>

                    <button
                      onClick={handleStartRecording}
                      className="mt-auto flex items-center justify-center gap-2 px-4 py-3 bg-transparent border border-white/20 rounded-lg text-white text-sm font-semibold cursor-pointer transition-all duration-200 hover:bg-white/10 hover:border-white/30 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                      disabled={
                        createAgent.isPending ||
                        videoUpload.isUploading ||
                        isRecording ||
                        !selectedScreen
                      }
                    >
                      <Play size={16} />
                      Start Recording
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full">
                <textarea
                  value={agentTextDescription}
                  onChange={(e) => setAgentTextDescription(e.target.value)}
                  placeholder="Describe the behavior you want the agent to learn..."
                  disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
                  className="w-full h-[300px] p-4 bg-zinc-900/80 border border-zinc-700/60 rounded-lg text-white text-sm resize-none transition-colors duration-200 focus:outline-none focus:border-white/40 placeholder:text-zinc-500 disabled:opacity-50"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 p-6 border-t border-zinc-700/60">
          <button
            onClick={handleClose}
            className="flex-1 px-6 py-3 bg-transparent text-zinc-400 border border-white/20 rounded-lg font-semibold cursor-pointer transition-all duration-200 hover:bg-white/10 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-white to-zinc-200 text-zinc-900 border border-zinc-700/20 rounded-lg font-semibold cursor-pointer transition-all duration-200 hover:from-zinc-200 hover:to-zinc-300 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            disabled={createAgent.isPending || videoUpload.isUploading || isRecording}
          >
            {isRecording
              ? "Recording..."
              : videoUpload.isUploading
              ? "Uploading..."
              : createAgent.isPending
              ? "Creating..."
              : "Create Agent"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateAgentModal;
