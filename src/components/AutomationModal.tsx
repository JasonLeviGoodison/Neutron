import React, { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import Modal from "./Modal";
import CreateAgentModal from "./CreateAgentModal";
import ConfirmationModal from "./ConfirmationModal";
import useAccountAgents from "../hooks/useAccountAgents";
import useDeleteAgent from "../hooks/useDeleteAgent";
import { useAgent } from "../contexts/AgentContext";
import { useScreenRecordingContext } from "../contexts/ScreenRecordingContext";
import { Agent } from "../requests/types";
import Button from "./Button";
import AgentCards from "./AgentCards";

interface AutomationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AutomationModal: React.FC<AutomationModalProps> = ({ isOpen, onClose }) => {
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    agent: Agent | null;
  }>({ isOpen: false, agent: null });

  const { data: agentsData, isLoading, error } = useAccountAgents();
  const deleteAgentMutation = useDeleteAgent();
  const {
    recordedVideo,
    clearRecording,
    showCreateAgentModal,
    setShowCreateAgentModal,
    clearFormState,
  } = useScreenRecordingContext();
  const { setSelectedAgentId, computerUseEnabledRef, sendMessage } = useAgent();

  const agents = agentsData?.agents || [];

  const handleUseAgent = (agentId: string) => {
    console.log("Using agent:", agentId);
    setSelectedAgentId(agentId);
    computerUseEnabledRef.current = true;
    onClose();
    sendMessage("Start automation");
  };

  const handleCreateNewAgent = () => {
    clearRecording();
    clearFormState();
    setShowCreateAgentModal(true);
  };

  const handleCloseCreateModal = () => {
    clearRecording();
    setShowCreateAgentModal(false);
  };

  const handleDeleteAgent = (agent: Agent) => {
    setDeleteConfirmation({ isOpen: true, agent });
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmation.agent) {
      deleteAgentMutation.mutate(deleteConfirmation.agent.id);
      setDeleteConfirmation({ isOpen: false, agent: null });
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirmation({ isOpen: false, agent: null });
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="AI Automation">
        <div className="p-0 max-h-[60vh] flex flex-col">
          <div className="flex-1 overflow-y-auto">
            {isLoading && (
              <div className="flex items-center justify-center gap-3 py-8 px-4 text-zinc-400 font-medium">
                <Loader2 size={20} className="animate-spin" />
                <span>Loading agents...</span>
              </div>
            )}

            {error && (
              <div className="py-6 px-4 text-red-400 text-center font-medium">
                <p>Failed to load agents: {error.message}</p>
              </div>
            )}

            {!isLoading && !error && agents.length === 0 && (
              <div className="text-center py-8 px-4">
                <div className="text-6xl mb-6 opacity-80">🤖</div>
                <div className="text-white text-xl font-semibold mb-3 tracking-tight">
                  No agents yet
                </div>
                <div className="text-zinc-400 text-base leading-relaxed">
                  Create your first AI agent to get started
                </div>
              </div>
            )}

            {!isLoading && !error && agents.length > 0 && (
              <div className="p-3">
                <AgentCards
                  agents={agents}
                  onUseAgent={handleUseAgent}
                  onDeleteAgent={handleDeleteAgent}
                />
              </div>
            )}
          </div>

          <div className="border-t border-zinc-700/60 p-3 mt-auto">
            <Button variant="default" size="lg" onClick={handleCreateNewAgent} className="w-full">
              <Plus size={18} />
              Create new agent
            </Button>
          </div>
        </div>
      </Modal>

      <CreateAgentModal
        isOpen={showCreateAgentModal}
        onClose={handleCloseCreateModal}
        recordedVideo={recordedVideo}
      />

      <ConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={handleCancelDelete}
        onConfirm={handleConfirmDelete}
        title="Delete Agent"
        message={`Are you sure you want to delete "${deleteConfirmation.agent?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={deleteAgentMutation.isPending}
      />
    </>
  );
};

export default AutomationModal;
