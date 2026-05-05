// TODO this file requires a huge refactor

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import { normalizeBullets } from "../../utils/markdown";
import { Plus, File as FileIcon } from "lucide-react";
import { ApiMessage, ConversationRole, FunctionCallOutputResponse } from "../../types";
import { buildDisplayItems, DisplayAttachment } from "../../utils/messageDisplay";
import Button from "../Button";
import CreateAgentModal from "../CreateAgentModal";
import ConfirmationModal from "../ConfirmationModal";
import Modal from "../Modal";
import useDeleteAgent from "../../hooks/useDeleteAgent";
import { useAgent } from "../../contexts/AgentContext";
import { useScreenRecordingContext } from "../../contexts/ScreenRecordingContext";
import { Agent } from "../../requests/types";
import "./MessageList.css";
import { ComputerActionComponent } from "./ComputerActionComponent";
import AgentMessage from "./AgentMessage";
import UserMessage from "./UserMessage";
import { insertIntoFrontmost } from "../../lib/tabInsert";
import { buildMarkdownComponents } from "./MarkdownComponents";

interface MessageListProps {
  messages: ApiMessage[];
}

const MessageList: React.FC<MessageListProps> = ({ messages }) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    agent: Agent | null;
  }>({ isOpen: false, agent: null });

  const deleteAgentMutation = useDeleteAgent();
  const { isAgentRunning, computerUseEnabled, streamingContent, isStreamingContent } = useAgent();

  const { recordedVideo, clearFormState, clearRecording } = useScreenRecordingContext();

  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string>("");
  const [modalCopied, setModalCopied] = useState(false);
  const [expandedFunctionOutputs, setExpandedFunctionOutputs] = useState<Record<number, boolean>>(
    {}
  );

  const markdownComponents = useMemo(() => buildMarkdownComponents(), []);

  const displayItems = useMemo(() => buildDisplayItems(messages), [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleCreateNewAgent = () => {
    clearRecording();
    clearFormState();
    setShowCreateModal(true);
  };

  const handleCloseCreateModal = () => {
    clearRecording();
    setShowCreateModal(false);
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

  const displayFunctionName = (name: string) => {
    const withoutOs = name.replace(/^os[_\s-]?/i, "");
    return withoutOs
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  };

  const renderMessage = (
    message: ApiMessage,
    index: number,
    attachments: DisplayAttachment[] = []
  ) => {
    const getRoleClass = (role: ConversationRole) => {
      switch (role) {
        case ConversationRole.User:
          return "user-message";
        case ConversationRole.Agent:
          return "assistant-message";
        case ConversationRole.System:
          return "system-message";
        default:
          return "";
      }
    };

    const renderContent = () => {
      switch (message.response.type) {
        case "image":
          return (
            <div className="message-content">
              <div className="image-message">
                <img
                  src={message.response.imageUrl}
                  alt={message.response.content}
                  className="screenshot"
                  style={{ maxWidth: "300px", maxHeight: "200px" }}
                />
                {message.response.content && (
                  <div className="image-caption">{message.response.content}</div>
                )}
              </div>
            </div>
          );
        case "content": {
          if (message.role === ConversationRole.Agent) {
            return <AgentMessage message={message} />;
          }
          if (message.role === ConversationRole.User) {
            return <UserMessage message={message} attachments={attachments} />;
          }
          return (
            <div className="message-content">
              <ReactMarkdown components={markdownComponents}>
                {normalizeBullets(message.response.content)}
              </ReactMarkdown>
            </div>
          );
        }
        case "error":
          return <div className="message-content error">Error: {message.response.error}</div>;
        case "input_file": {
          return (
            <div className="message-content">
              <div className="flex items-center gap-2 px-2 py-1 rounded border border-slate-600/30 bg-slate-900/50 inline-flex">
                <FileIcon className="w-4 h-4 text-slate-300" />
                <span className="text-xs text-slate-300">{message.response.filename}</span>
              </div>
            </div>
          );
        }
        case "function_call": {
          const functionCall = message.response as any;
          const nextMessage = messages[index + 1];
          const hasOutput = nextMessage && nextMessage.response.type === "function_call_output";
          const outputText = hasOutput
            ? (nextMessage.response as FunctionCallOutputResponse)?.output?.toString?.() || ""
            : "";
          const hasArgs =
            !!functionCall?.arguments &&
            typeof functionCall.arguments === "object" &&
            Object.keys(functionCall.arguments).length > 0;

          return (
            <div className="px-3 py-2 flex" data-overlay-interactive>
              <div
                className={[
                  "relative w-fit max-w-[450px] overflow-hidden",
                  "rounded-2xl border border-slate-200/80",
                  "bg-gradient-to-b from-white/95 to-slate-50/90",
                  "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),_0_12px_28px_rgba(0,0,0,0.18)]",
                  "backdrop-blur-xl",
                  "px-4 py-3",
                  "text-[#212121]",
                ].join(" ")}
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[14px] font-semibold">
                      {displayFunctionName(functionCall.name)}
                    </div>
                    {hasOutput && <span className="text-green-600 ml-2">✔</span>}
                  </div>
                  {hasArgs && (
                    <div className="rounded border border-slate-200 bg-white/70 px-3 py-2 max-w-full">
                      {Object.entries(functionCall.arguments).map(([key, value]: any) => (
                        <div key={key} className="flex text-[13px] mt-1 first:mt-0">
                          <span className="text-slate-600 mr-2">{key}:</span>
                          <span className="text-slate-900 flex-1 break-words">
                            {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {hasOutput && (
                    <div className="mt-2">
                      <button
                        className="text-[13px] px-2 py-1 rounded border border-slate-200 bg-white/80 hover:bg-white"
                        onClick={() =>
                          setExpandedFunctionOutputs((prev) => ({
                            ...prev,
                            [index]: !prev[index],
                          }))
                        }
                        title={expandedFunctionOutputs[index] ? "Hide result" : "Show result"}
                      >
                        {expandedFunctionOutputs[index] ? "Hide result" : "Show result"}
                      </button>
                    </div>
                  )}
                  {hasOutput && expandedFunctionOutputs[index] && (
                    <div className="mt-2 rounded border border-slate-200 bg-white/70 max-w-full">
                      <pre className="m-0 p-2 text-[13px] text-slate-900 overflow-x-auto whitespace-pre">
                        {outputText}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        }
        case "function_call_output":
          if (messages[index - 1]?.response.type === "function_call") {
            return null;
          }

          const functionOutput = message.response;
          const outputText = functionOutput.output?.toString() || "";
          const isPending = !outputText || outputText.trim() === "";

          return (
            <div className="px-3 py-2 flex" data-overlay-interactive>
              <div
                className={[
                  "relative w-fit max-w-[min(720px,80%)] overflow-hidden",
                  "rounded-2xl border border-slate-200/80",
                  "bg-gradient-to-b from-white/95 to-slate-50/90",
                  "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),_0_12px_28px_rgba(0,0,0,0.18)]",
                  "backdrop-blur-xl",
                  "px-4 py-3",
                  "text-[#212121]",
                ].join(" ")}
              >
                {outputText ? (
                  <div className="rounded border border-slate-200 bg-white/70 max-w-full">
                    <pre className="m-0 p-2 text-[13px] text-slate-900 overflow-x-auto whitespace-pre">
                      {outputText}
                    </pre>
                  </div>
                ) : (
                  <div className="p-1 text-slate-600 text-[13px] italic">
                    {isPending ? "Waiting for output..." : ""}
                  </div>
                )}
              </div>
            </div>
          );
        case "computer_call":
          const computerCall = message.response;
          console.log("🔍 [MessageList] computer_call", computerCall);
          return <ComputerActionComponent computerCall={computerCall} />;
        case "computer_call_output":
          const computerOutput = message.response as any;
          const hasScreenshot = computerOutput.output?.image_url;
          return (
            <div className="message-content">
              <div className="computer-output">✅ Action completed</div>
              {hasScreenshot && (
                <img
                  src={computerOutput.output.image_url}
                  alt="Screenshot after action"
                  className="screenshot"
                />
              )}
            </div>
          );
        default:
          return (
            <div className="message-content">
              Unknown message type: {(message.response as any).type}
            </div>
          );
      }
    };

    return (
      <div
        key={index}
        className={`message ${getRoleClass(message.role)} ${
          message.response.type === "error" ? "error-message" : ""
        }`}
      >
        {renderContent()}
      </div>
    );
  };

  return (
    <AnimatePresence>
      <motion.div
        className="message-list-container"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="messages messages-compact">
          {messages.length === 0 && !isAgentRunning ? (
            <div className="empty-state-container">
              {computerUseEnabled && (
                <div className="create-agent-section">
                  <Button variant="default" size="md" onClick={handleCreateNewAgent}>
                    <Plus size={18} />
                    Create new agent
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <>
              {displayItems.map((item, idx) => renderMessage(item.base, idx, item.attachments))}
              {isStreamingContent && streamingContent && (
                <AgentMessage
                  message={
                    {
                      role: ConversationRole.Agent,
                      response: { type: "content", content: streamingContent },
                    } as ApiMessage
                  }
                />
              )}

              {/* Thinking state when agent is running but not actively streaming */}
              {!isStreamingContent && isAgentRunning && (
                <div className="px-3 py-2 flex" data-overlay-interactive>
                  <div
                    className={[
                      "relative w-fit max-w-[min(720px,80%)] overflow-hidden",
                      "rounded-2xl border border-zinc-200/90",
                      "bg-[rgba(250,250,250,0.88)]",
                      "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),_0_12px_28px_rgba(0,0,0,0.18)]",
                      "backdrop-blur-xl",
                      "px-3 py-2",
                      "flex flex-row",
                    ].join(" ")}
                  >
                    <div className="flex items-center gap-1">
                      <span className="thinking-dot" />
                      <span className="thinking-dot" />
                      <span className="thinking-dot" />
                    </div>
                    <span className="thinking-label text-zinc-600 ml-2">Thinking</span>
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>

        <CreateAgentModal
          isOpen={showCreateModal}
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

        <Modal isOpen={isCodeModalOpen} onClose={() => setIsCodeModalOpen(false)} title="Code">
          <div className="code-modal">
            <div className="code-modal-toolbar">
              <button
                className="code-action-btn"
                onClick={async () => {
                  await insertIntoFrontmost(expandedCode);
                }}
                title="Insert into frontmost app"
              >
                Insert{" "}
                <span className="kbd-hint" style={{ marginLeft: 6 }}>
                  Tab
                </span>
              </button>
              <button
                className="code-action-btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(expandedCode);
                    setModalCopied(true);
                    setTimeout(() => setModalCopied(false), 1200);
                  } catch {}
                }}
                title={modalCopied ? "Copied" : "Copy to clipboard"}
              >
                {modalCopied ? (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    Copied
                  </motion.span>
                ) : (
                  "Copy"
                )}
              </button>
            </div>
            <pre className="code-block code-modal-pre">
              <code>{expandedCode}</code>
            </pre>
          </div>
        </Modal>
      </motion.div>
    </AnimatePresence>
  );
};

export default MessageList;
