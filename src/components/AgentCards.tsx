import React, { useState, useEffect } from "react";
import { MoreVertical, Trash2, Pencil, Play } from "lucide-react";
import { Agent } from "../requests/types";

interface AgentCardsProps {
  agents: Agent[];
  onUseAgent: (agentId: string) => void;
  onDeleteAgent: (agent: Agent) => void;
}

const AgentCards: React.FC<AgentCardsProps> = ({ agents, onUseAgent, onDeleteAgent }) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const toggleMenu = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(openMenuId === id ? null : id);
  };

  useEffect(() => {
    const handleClickOutside = () => setOpenMenuId(null);
    if (openMenuId) document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [openMenuId]);

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-2.5 max-w-full">
      {agents.map((agent) => {
        const id = String(agent.id);
        return (
          <div
            key={id}
            className={`bg-gradient-to-br from-[#1a1a1a] to-[#252525] border border-[#333] rounded-xl p-3 cursor-pointer transition-all duration-300 relative hover:-translate-y-0.5 hover:shadow-[0_8px_25px_rgba(0,0,0,0.3)] hover:border-[#3b82f6] hover:bg-gradient-to-br hover:from-[#1f1f1f] hover:to-[#2a2a2a] ${
              openMenuId === id ? "z-20" : ""
            }`}
            onClick={() => agent.finishedUploadingAt && onUseAgent(id)}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0 pr-2">
                <div className="text-white text-[0.95rem] font-semibold mb-0.5 truncate">
                  {agent.name}
                </div>
                <div className="text-[#bbb] text-[0.85rem] mb-1.5 leading-[1.3] line-clamp-2">
                  {agent?.description || "No description"}
                </div>
                <div className="text-xs font-semibold uppercase tracking-[0.5px]">
                  {agent.finishedUploadingAt ? (
                    <span className="text-[#34d399]">Ready</span>
                  ) : (
                    <span className="text-[#fbbf24]">Processing...</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-white text-[0.85rem] font-semibold cursor-pointer transition-all duration-200 rounded-md border ${
                    !agent.finishedUploadingAt
                      ? "bg-[#374151] border-[#374151] text-[#9ca3af] cursor-not-allowed"
                      : "bg-[#3b82f6] border-[#3b82f6] hover:bg-[#2563eb] hover:border-[#2563eb]"
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUseAgent(id);
                  }}
                  disabled={!agent.finishedUploadingAt}
                >
                  <Play size={13} />
                  Use
                </button>

                <div className="relative z-10">
                  <button
                    className="flex items-center justify-center p-1.5 bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-md text-[#bbb] cursor-pointer transition-all duration-200 hover:bg-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)]"
                    onClick={(e) => toggleMenu(id, e)}
                    title="More options"
                  >
                    <MoreVertical size={13} />
                  </button>

                  {openMenuId === id && (
                    <div className="absolute right-0 top-full mt-1 bg-[#2a2a2a] border border-[#444] rounded-lg shadow-xl min-w-[180px] z-50">
                      <button
                        onClick={handleEdit}
                        className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-white hover:bg-[#3a3a3a]"
                      >
                        <Pencil size={14} />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAgent(agent);
                          setOpenMenuId(null);
                        }}
                        className="flex items-center space-x-2 w-full px-3 py-2 text-sm text-red-400 hover:bg-red-900/30"
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AgentCards;
