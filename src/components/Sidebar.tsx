import React, { useState, useRef } from "react";
import { AnimatePresence, motion, useMotionValue, useDragControls } from "framer-motion";
import { writeSidebarX } from "../utils/sidebarPosition";
import { getInitialSidebarX } from "../utils/initialSidebarPosition";
import { ApiMessage } from "../types";
import { useAgent } from "../contexts/AgentContext";
import MessageList from "./message-list/MessageList";
import useAccountAgents from "../hooks/useAccountAgents";
import ModelSelectionModal from "./ModelSelectionModal";
import SettingsModal from "./SettingsModal";
import AutomationModal from "./AutomationModal";
import { AIProvider } from "../requests/types";
import Composer from "./Composer";
import { useApp } from "../contexts/AppContext";
import ConversationsModal from "./ConversationsModal";
import { IntegrationsModal } from "./Integrations";

interface SidebarProps {
  messages: ApiMessage[];
  onSendMessage: (message: string, screenshots?: string[]) => void;
  onNewChat: () => Promise<void>;
}

const Sidebar: React.FC<SidebarProps> = ({ messages, onSendMessage, onNewChat }) => {
  const {
    selectedAgentId,
    currentProvider,
    setCurrentProvider,
    isAgentRunning,
    computerUseEnabledRef,
  } = useAgent();
  const { isSidebarVisible } = useApp();
  const { data: agentsData } = useAccountAgents();
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [showModelModal, setShowModelModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showAutomationModal, setShowAutomationModal] = useState<boolean>(false);
  const [showIntegrationsModal, setShowIntegrationsModal] = useState<boolean>(false);
  const [showConversationsModal, setShowConversationsModal] = useState<boolean>(false);
  const initialX = React.useMemo(() => getInitialSidebarX(), []);
  const x = useMotionValue(initialX);
  const dragControls = useDragControls();

  const agents = agentsData?.agents || [];
  const selectedAgent = selectedAgentId
    ? agents.find((agent) => agent.id === selectedAgentId)
    : null;
  const isEmpty = messages.length === 0;

  const handleProviderChange = (provider: AIProvider) => {
    setCurrentProvider(provider);
    setShowModelModal(false);
  };

  return (
    <motion.div
      ref={sidebarRef}
      className={`fixed right-2 bottom-0 w-full ${
        isEmpty ? "max-w-md" : "max-w-2xl"
      } h-[98vh] z-[10000] pointer-events-auto`}
      animate={{ maxWidth: isEmpty ? 448 : 672 }}
      transition={{ duration: 0.35, ease: "easeInOut" }}
      initial={false}
      drag="x"
      dragListener={false}
      dragControls={dragControls}
      dragMomentum={false}
      dragElastic={0.05}
      onDragEnd={() => writeSidebarX(x.get())}
      style={{
        opacity: 1,
        pointerEvents: "auto",
        transition: "opacity 300ms ease-out",
        overflow: "visible",
        x,
      }}
    >
      <div
        className="sidebar-content"
        style={{ position: "relative", display: "flex", flexDirection: "column", height: "100%" }}
      >
        {!isEmpty && (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              className="scrollbar-hidden"
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                paddingBottom: 200, // Leave room for agent badge + composer
                overscrollBehavior: "contain",
              }}
            >
              <MessageList messages={messages} />
              <AnimatePresence>
                {selectedAgent && (
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 16 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="mt-4 mx-1 rounded-md border border-cyan-700/40 bg-gradient-to-br from-cyan-600 to-cyan-700/90 text-white shadow-md backdrop-blur-sm"
                    data-overlay-interactive
                  >
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-sm font-semibold leading-tight">
                          Using Agent: {selectedAgent.name}
                        </div>
                        <div className="mt-1 text-[11px] leading-snug text-zinc-100/85">
                          computer use is brand new technology has a long way to go. Schedule a call
                          with us to discuss your use case if its not working
                        </div>
                        <div className="text-xs font-medium text-zinc-100/80">
                          AI Agent Selected
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
        <Composer
          onSendMessage={onSendMessage}
          onNewChat={onNewChat}
          currentProvider={currentProvider}
          onOpenProviderModal={() => setShowModelModal(true)}
          onOpenSettings={() => setShowSettingsModal(true)}
          onOpenAutomation={() => setShowAutomationModal(true)}
          onOpenIntegrations={() => setShowIntegrationsModal(true)}
          isSidebarVisible={isSidebarVisible}
          onOpenConversations={() => setShowConversationsModal(true)}
          onDragHandlePointerDown={(e) => dragControls.start(e)}
        />
      </div>
      <ModelSelectionModal
        isOpen={showModelModal}
        onClose={() => setShowModelModal(false)}
        currentProvider={currentProvider}
        onProviderChange={handleProviderChange}
        isAgentRunning={isAgentRunning}
        computerUseEnabled={computerUseEnabledRef.current}
      />
      <SettingsModal isOpen={showSettingsModal} onClose={() => setShowSettingsModal(false)} />
      <AutomationModal isOpen={showAutomationModal} onClose={() => setShowAutomationModal(false)} />
      <IntegrationsModal
        isOpen={showIntegrationsModal}
        onClose={() => setShowIntegrationsModal(false)}
      />
      <ConversationsModal
        isOpen={showConversationsModal}
        onClose={() => setShowConversationsModal(false)}
      />
    </motion.div>
  );
};

export default Sidebar;
