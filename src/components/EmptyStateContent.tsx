import React from "react";
import { Loader2, Play, Trash2 } from "lucide-react";
import PromptCards from "./PromptCards";
import AgentCards from "./AgentCards";
import { Agent } from "../requests/types";

interface EmptyStateContentProps {
  isLoading: boolean;
  error: any;
  displayAgents: Agent[];
  onPromptSelect: (prompt: string) => void;
  onUseAgent: (agentId: string) => void;
  onDeleteAgent: (agent: Agent) => void;
}

const EmptyStateContent: React.FC<EmptyStateContentProps> = ({
  isLoading,
  error,
  displayAgents,
  onPromptSelect,
  onUseAgent,
  onDeleteAgent,
}) => {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-gray-500 gap-4">
        <Loader2 size={24} className="animate-spin" />
        <span>Loading agents...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-gray-500 gap-3 mt-10">
        <p>Failed to load agents</p>
        <PromptCards onPromptSelect={onPromptSelect} />
      </div>
    );
  }

  if (displayAgents.length > 0) {
    return (
      <div className="py-3 px-3 mt-10">
        <div className="text-center mb-4 prompt-cards-container">
          <h3
            className="section-title prompt-cards-header"
            style={{ marginBottom: 6, fontSize: "1.25rem" }}
          >
            Your AI Agents
          </h3>
          <p className="text-[#888] text-sm m-0 leading-[1.25]" style={{ marginTop: 0 }}>
            Choose an agent to get started or just ask a question
          </p>
        </div>
        <div className="">
          <AgentCards
            agents={displayAgents}
            onUseAgent={onUseAgent}
            onDeleteAgent={onDeleteAgent}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mt-10">
      <PromptCards onPromptSelect={onPromptSelect} />
    </div>
  );
};

export default EmptyStateContent;
