import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, ArrowUp, GripVertical } from "lucide-react";
import { AIProvider } from "../requests/types";
import ContextTray from "./ContextTray";
import { cls } from "./utils";
import { focusTextareaToEnd } from "../utils/focus";
import { useAgent } from "../contexts/AgentContext";
import { useKeyboard } from "../contexts/KeyboardContext";
import DatadogLogger from "../lib/logger";
import FloatingComposerSettings from "./FloatingComposerSettings";
import { useAutoInsertStreaming } from "../hooks/useAutoInsertStreaming";
import { usePostHog } from "../lib/analytics";
import { useVoiceRecordingContext } from "../contexts/VoiceRecordingContext";
import VoiceRecordingIndicator from "./VoiceRecordingIndicator";
import { MicrophoneSolidIcon } from "./ui/icons/heroicons-microphone-solid";
import GlassButton from "./ui/GlassButton";
import KeyCap from "./ui/KeyCap";

interface ComposerProps {
  onSendMessage: (message: string, screenshots?: string[]) => void;
  onNewChat: () => void;
  currentProvider: AIProvider;
  onOpenProviderModal: () => void;
  onOpenSettings: () => void;
  onOpenAutomation: () => void;
  onOpenIntegrations?: () => void;
  isSidebarVisible: boolean;
  onOpenConversations: () => void;
  onDragHandlePointerDown?: (event: any) => void;
}

const Composer: React.FC<ComposerProps> = ({
  onSendMessage,
  onNewChat,
  currentProvider,
  onOpenProviderModal,
  onOpenAutomation,
  onOpenIntegrations,
  isSidebarVisible,
  onOpenConversations,
  onDragHandlePointerDown,
}) => {
  const posthog = usePostHog();
  const { isAgentRunning, stopAgent, draftMessage, setDraftMessage, computerUseEnabledRef } =
    useAgent();

  const { registerNewChatHandler, registerSendMessageHandler } = useKeyboard();
  const { resetAutoInsert } = useAutoInsertStreaming();
  const { isRecording, isTranscribing, audioLevel, startVoiceRecording, stopVoiceRecording } =
    useVoiceRecordingContext();

  const [inputValue, setInputValue] = useState(draftMessage);
  const [lineCount, setLineCount] = useState(1);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const composerRef = React.useRef<HTMLDivElement>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const holdTimerRef = React.useRef<number | null>(null);
  const hasStartedRecordingRef = React.useRef(false);
  const isHoldingRef = React.useRef(false);
  const [updateInfo, setUpdateInfo] = useState<{ version?: string } | null>(null);

  const closeSettings = () => setIsSettingsOpen(false);

  const getProviderDisplayName = () => {
    switch (currentProvider) {
      case AIProvider.Anthropic:
        return "Claude";
      case AIProvider.OpenAI:
        return "OpenAI";
      case AIProvider.Gemini:
        return "Gemini";
      default:
        return "Model";
    }
  };

  const handleSend = () => {
    const message = inputValue.trim();
    if (!message || isAgentRunning) return;
    posthog?.capture("send_message", { length: message.length, source: "composer" });
    onSendMessage(message);
    setInputValue("");
    if (computerUseEnabledRef.current) {
      window.electronAPI.focusFrontmostApp();
    }
    DatadogLogger.info(`🚀 Sending message: ${message.length} characters`);
  };

  const HOLD_LENGTH = 150;

  const onMouseDownVoice = () => {
    if (isAgentRunning || isRecording || isTranscribing) return;
    isHoldingRef.current = true;
    holdTimerRef.current = window.setTimeout(() => {
      hasStartedRecordingRef.current = true;
      posthog?.capture("voice_transcribe_start", { mode: "normal", source: "composer" });
      startVoiceRecording("normal");
    }, HOLD_LENGTH);
  };

  const onMouseUpVoice = () => {
    const timer = holdTimerRef.current;
    holdTimerRef.current = null;
    const started = hasStartedRecordingRef.current;
    hasStartedRecordingRef.current = false;
    const wasHolding = isHoldingRef.current;
    isHoldingRef.current = false;
    if (!wasHolding) return;
    if (timer) {
      clearTimeout(timer);
      if (!isAgentRunning) handleSend();
      return;
    }
    if (started) {
      stopVoiceRecording();
      posthog?.capture("voice_transcribe_stop", { source: "composer" });
    }
  };

  const onClickMic = () => {
    if (isAgentRunning) return;
    if (isRecording) {
      stopVoiceRecording();
      posthog?.capture("voice_transcribe_stop", { source: "composer_button" });
    } else if (!isTranscribing) {
      posthog?.capture("voice_transcribe_start", { mode: "normal", source: "composer_button" });
      startVoiceRecording("normal");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      if (isAgentRunning) {
        return;
      }
      e.preventDefault();
      handleSend();
    }
  };

  const handleNewChatClick = async () => {
    try {
      if (isAgentRunning) {
        await stopAgent();
      }
      resetAutoInsert();
      await onNewChat();
    } catch (error) {
      DatadogLogger.error(`Failed to start new chat: ${error}`);
    }
  };

  useEffect(() => {
    setDraftMessage(inputValue);
  }, [inputValue, setDraftMessage]);

  useEffect(() => {
    if (!isSidebarVisible) return;
    focusTextareaToEnd(textareaRef);
  }, [isSidebarVisible]);

  useEffect(() => {
    const handleNewChat = async () => {
      try {
        await stopAgent();
        resetAutoInsert();
        await onNewChat();
      } catch (error) {
        DatadogLogger.error(`Failed to start new chat: ${error}`);
      }
    };

    registerNewChatHandler(handleNewChat);
    registerSendMessageHandler(() => {
      if (!isAgentRunning && inputValue.trim() && computerUseEnabledRef.current) {
        handleSend();
      }
    });
  }, [
    registerNewChatHandler,
    registerSendMessageHandler,
    isAgentRunning,
    computerUseEnabledRef,
    inputValue,
    stopAgent,
    onNewChat,
    handleSend,
    resetAutoInsert,
  ]);

  useEffect(() => {
    const handlePromptSelect = (event: CustomEvent) => {
      const { prompt } = event.detail;
      setInputValue(prompt);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 100);
    };

    window.addEventListener("prompt-selected", handlePromptSelect as EventListener);
    return () => window.removeEventListener("prompt-selected", handlePromptSelect as EventListener);
  }, []);

  useEffect(() => {
    const handleAgentContentComplete = () => {
      setTimeout(() => {
        focusTextareaToEnd(textareaRef);
      }, 100);
    };

    window.electronAPI.onAgentContentComplete(handleAgentContentComplete);

    return () => {};
  }, []);

  useEffect(() => {
    const remove = window.electronAPI.onUpdateDownloaded((info) => {
      setUpdateInfo(info || {});
    });
    return () => {
      remove();
    };
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      const textarea = textareaRef.current;
      const lineHeight = 20;
      const minHeight = 40;

      textarea.style.height = "auto";
      const scrollHeight = textarea.scrollHeight;
      const calculatedLines = Math.max(1, Math.floor((scrollHeight - 16) / lineHeight));

      setLineCount(calculatedLines);

      if (calculatedLines <= 12) {
        textarea.style.height = `${Math.max(minHeight, scrollHeight)}px`;
        textarea.style.overflowY = "hidden";
      } else {
        textarea.style.height = `${minHeight + 11 * lineHeight}px`;
        textarea.style.overflowY = "auto";
      }
    }
  }, [inputValue]);

  const containerRing = computerUseEnabledRef.current ? "ring-1 ring-red-500/50" : "ring-0";

  return (
    <AnimatePresence>
      <motion.div
        ref={composerRef}
        className="px-4 py-3 group overflow-visible"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          flexShrink: 0,
          pointerEvents: "auto",
        }}
        data-overlay-interactive
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="relative mx-auto overflow-visible" style={{ maxWidth: 768 }}>
          <button
            type="button"
            className={cls(
              "h-6 w-6 flex items-center justify-center",
              "absolute -left-8 top-1/2 -translate-y-1/2",
              "rounded cursor-grab no-drag select-none touch-none",
              "opacity-0 group-hover:opacity-100 transition-opacity duration-150"
            )}
            onPointerDown={(e) => onDragHandlePointerDown?.(e.nativeEvent as any)}
            aria-label="Drag"
            data-overlay-interactive-important
          >
            <GripVertical size={14} className="text-white/60" />
          </button>

          <div
            className="relative rounded-[36px] backdrop-blur-[42px] shadow-[0px_1px_0px_0px_inset_rgba(255,255,255,0.25),0px_4px_20px_0px_inset_rgba(255,255,255,0.25),_0_12px_28px_rgba(0,0,0,0.18)] overflow-visible"
            style={{
              background:
                "linear-gradient(-44.5787deg, rgba(232, 85, 88, 0) 77.365%, rgba(232, 146, 85, 0.1) 98.689%), linear-gradient(90deg, rgba(245, 245, 245, 0.95) 0%, rgba(245, 245, 245, 0.95) 100%)",
            }}
          >
            <div className="flex flex-col gap-3 p-1.5">
              <div
                className="backdrop-blur-[78px] rounded-[30px] shadow-[0px_1px_0px_0px_rgba(255,255,255,0.4),0px_4px_12px_0px_inset_rgba(0,0,0,0.04)] pt-3 px-3 pb-1.5 relative"
                style={{ backgroundColor: "rgba(200, 200, 200, 0.5)" }}
              >
                <div className="px-1 mb-3">
                  <textarea
                    ref={textareaRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isAgentRunning ? "Agent is running..." : "Ask me anything"}
                    rows={1}
                    className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-[#212121]/70 transition-all duration-200 min-h-[24px] text-[#212121] leading-[20px] font-normal"
                    style={{
                      height: "auto",
                      overflowY: lineCount > 12 ? "auto" : "hidden",
                      pointerEvents: "auto",
                      textShadow: "rgba(255,255,255,0.4) 0px 1px 0px",
                      fontFamily: "'SF Pro', -apple-system, BlinkMacSystemFont, sans-serif",
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1">
                    <ContextTray />
                  </div>

                  <div className="flex items-center gap-2 shrink-0 relative">
                    <button
                      onClick={onClickMic}
                      disabled={isAgentRunning || isTranscribing}
                      aria-label={isRecording ? "Stop recording" : "Start recording"}
                      className={cls(
                        "relative inline-flex items-center justify-center rounded-full h-8 w-8 transition focus-visible:outline-none focus-visible:ring-2",
                        isRecording
                          ? "bg-red-600 text-white focus-visible:ring-red-500"
                          : "bg-white shadow-[0px_18px_16px_0px_rgba(0,0,0,0.28)] text-zinc-900 hover:bg-zinc-50 focus-visible:ring-zinc-300",
                        isAgentRunning || isTranscribing ? "opacity-50 cursor-not-allowed" : ""
                      )}
                      data-overlay-interactive-important
                      title={isRecording ? "Stop recording" : "Start recording"}
                    >
                      {isRecording ? (
                        <div className="absolute inset-0">
                          <VoiceRecordingIndicator audioLevel={audioLevel} />
                        </div>
                      ) : null}
                      {!isRecording && isTranscribing ? (
                        <Loader2 className="relative z-10 h-4 w-4 animate-spin text-zinc-900" />
                      ) : (
                        <MicrophoneSolidIcon size={16} className="relative z-10" />
                      )}
                    </button>
                    <button
                      onClick={() => {
                        if (isHoldingRef.current || hasStartedRecordingRef.current) return;
                        if (!isAgentRunning && !inputValue.trim()) return;
                        if (isAgentRunning) {
                          stopAgent();
                        } else {
                          handleSend();
                        }
                      }}
                      onMouseDown={onMouseDownVoice}
                      onMouseUp={onMouseUpVoice}
                      onMouseLeave={onMouseUpVoice}
                      className={cls(
                        "relative inline-flex items-center justify-center rounded-full h-8 w-8 transition focus-visible:outline-none focus-visible:ring-2",
                        isAgentRunning
                          ? "bg-red-600 hover:bg-red-700 text-white focus-visible:ring-red-500 shadow-[0px_18px_16px_0px_rgba(0,0,0,0.28)]"
                          : "bg-white shadow-[0px_18px_16px_0px_rgba(0,0,0,0.28)] text-zinc-900 hover:bg-zinc-50 focus-visible:ring-zinc-300",
                        !isAgentRunning && !inputValue.trim() ? "opacity-50 cursor-not-allowed" : ""
                      )}
                      aria-label={isAgentRunning ? "Stop" : "Send"}
                      aria-disabled={!isAgentRunning && !inputValue.trim()}
                      data-overlay-interactive-important
                    >
                      {isAgentRunning ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowUp className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between px-3 py-1.5">
                <GlassButton
                  onClick={() => {
                    posthog?.capture("new_chat_click");
                    handleNewChatClick();
                  }}
                  title="Start a new conversation"
                  className="gap-1 text-[15px] leading-[14px]"
                >
                  <span>New</span>
                  <div className="flex items-center gap-0.5">
                    <KeyCap>⌘</KeyCap>
                    <span className="text-[16px] leading-[1.4]">+</span>
                    <KeyCap>N</KeyCap>
                  </div>
                </GlassButton>

                <div className="flex items-center gap-2">
                  <GlassButton
                    onClick={() => {
                      posthog?.capture("open_model_selector_click");
                      onOpenProviderModal();
                    }}
                    title="Select model"
                    className="text-[15px] leading-[14px]"
                  >
                    <span>{getProviderDisplayName()}</span>
                  </GlassButton>

                  <FloatingComposerSettings
                    isOpen={isSettingsOpen}
                    onToggle={() => setIsSettingsOpen((v) => !v)}
                    onClose={closeSettings}
                    onOpenProviderModal={onOpenProviderModal}
                    onOpenAutomation={onOpenAutomation}
                    onOpenIntegrations={onOpenIntegrations}
                    onNewChat={onNewChat}
                    onOpenConversations={onOpenConversations}
                    hasUpdate={Boolean(updateInfo)}
                    onInstallUpdate={() => {
                      posthog?.capture("update_restart_click", { source: "composer_settings" });
                      window.electronAPI.restartToUpdate();
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default Composer;
