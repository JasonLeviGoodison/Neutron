import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useRef,
  RefObject,
  useCallback,
} from "react";
import { AIProvider, ConversationsListResponse } from "../requests/types";
import { RequestType } from "../requests/api-types";
import { useRequest } from "../requests/renderer/useAuthenticatedRequests";
import { ApiMessage, ConversationRole } from "../types";
import { v4 as uuidv4 } from "uuid";
import DatadogLogger from "../lib/logger";
import { useRunningApps } from "./RunningAppContext";
import { selectModelFor } from "./utils";
import { initializeSettings, updateProvider } from "../lib/settings";
import { AuthContext } from "./AuthContext";
import ApiKeyModal from "../components/ApiKeyModal";

export enum ModelPreset {
  quick = "quick",
  smart = "smart",
}

export interface AgentContextType {
  isAgentRunning: boolean;
  setIsAgentRunning: (running: boolean) => void;
  currentProvider: AIProvider;
  setCurrentProvider: (provider: AIProvider) => void;
  modelPresetRef: RefObject<ModelPreset>;
  isSystemLocked: boolean;
  setIsSystemLocked: (locked: boolean) => void;
  computerUseEnabledRef: RefObject<boolean>;
  computerUseEnabled: boolean;
  setComputerUseEnabled: (enabled: boolean) => void;
  startAgent: () => Promise<void>;
  stopAgent: () => Promise<void>;
  getConversationId: () => string;
  resetConversationId: () => string;

  listConversations: (page: number, pageSize: number) => Promise<ConversationsListResponse>;
  openConversation: (id: string) => Promise<void>;

  newChat: () => Promise<string>;
  selectedAgentId: string | null;
  setSelectedAgentId: (agentId: string | null) => void;
  selectedAgentIdRef: RefObject<string | null>;
  clearSelectedAgent: () => void;
  handleEmergencyUnlock: () => Promise<void>;
  startSystemLock: () => Promise<void>;
  stopSystemLock: () => Promise<void>;
  // Message handling
  messages: ApiMessage[];
  sendMessage: (message: string, screenshots?: string[]) => Promise<void>;
  handleNewChat: () => Promise<void>;

  // Streaming state
  streamingContent: string;
  isStreamingContent: boolean;
  draftMessage: string;
  setDraftMessage: (value: string) => void;
  showPaywallAndStopAgent: (source?: string) => Promise<void>;
}

const AgentContext = createContext<AgentContextType | undefined>(undefined);

export const useAgent = () => {
  const context = useContext(AgentContext);
  if (context === undefined) {
    throw new Error("useAgent must be used within an AgentProvider");
  }
  return context;
};

interface AgentProviderProps {
  children: ReactNode;
}

export const AgentProvider: React.FC<AgentProviderProps> = ({ children }) => {
  const [isAgentRunning, setIsAgentRunning] = useState(false);
  const [modelPresetProvider, setModelPresetProvider] = useState<AIProvider>(AIProvider.Anthropic);
  const [cuModelPresetProvider, setCuModelPresetProvider] = useState<AIProvider>(
    AIProvider.Anthropic
  );
  const modelPresetRef = useRef(ModelPreset.smart);
  const [isSystemLocked, setIsSystemLocked] = useState(false);
  const computerUseEnabledRef = useRef(false);
  const [computerUseEnabled, setComputerUseEnabled] = useState(false);
  const [conversationId, setConversationId] = useState<string>(() => uuidv4());
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const selectedAgentIdRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [pendingApiKeyProvider, setPendingApiKeyProvider] = useState<AIProvider | null>(null);
  const [streamingContent, setStreamingContent] = useState<string>("");
  const [isStreamingContent, setIsStreamingContent] = useState(false);
  const isStreamingContentRef = useRef(false);
  const streamingContentRef = useRef<string>("");
  const [draftMessage, setDraftMessage] = useState<string>("");
  const { toAdditionalAppContexts, attachedFiles, clearAttached } = useRunningApps();
  const { openUpgradePaywall } = useContext(AuthContext);

  const updateSelectedAgentId = (agentId: string | null) => {
    selectedAgentIdRef.current = agentId;
    setSelectedAgentId(agentId);
  };

  useEffect(() => {
    selectedAgentIdRef.current = selectedAgentId;
  }, [selectedAgentId]);

  const getConversationId = (): string => {
    return conversationId;
  };

  const resetConversationId = (): string => {
    const newId = uuidv4();
    setConversationId(newId);
    return newId;
  };

  const makeRequest = useRequest(true);

  const listConversations = useCallback(
    async (page: number, pageSize: number): Promise<ConversationsListResponse> => {
      const resp = await makeRequest(RequestType.ConversationsList, { page, pageSize });
      return { items: resp.items || [], total: resp.total || 0 };
    },
    [makeRequest]
  );

  const openConversation = async (id: string) => {
    if (isAgentRunning && id !== conversationId) {
      await stopAgent();
    }
    const resp = await makeRequest(RequestType.ConversationGet, { id });
    setConversationId(resp.id);
    setMessages(resp.messages || []);
  };

  const startAgent = async () => {
    if (isAgentRunning) return;

    try {
      const currentConversationId = getConversationId();

      const provider = computerUseEnabledRef.current ? cuModelPresetProvider : modelPresetProvider;
      const model = selectModelFor(provider, modelPresetRef.current, computerUseEnabledRef.current);

      await window.electronAPI.startAgent({
        provider,
        model,
        conversationId: currentConversationId,
        computerUseEnabled: computerUseEnabledRef.current,
        selectedAgentId: selectedAgentIdRef.current,
      });

      setIsAgentRunning(true);
    } catch (error) {
      console.error("Failed to start agent:", error);
      const errorMessage: ApiMessage = {
        role: ConversationRole.Agent,
        response: {
          type: "error",
          error: "Failed to start agent",
        },
      };
      setMessages((prev) => [...prev, errorMessage]);
      throw error;
    }
  };

  const stopAgent = async () => {
    if (!isAgentRunning) return;

    try {
      await window.electronAPI.stopAgent();
      setIsAgentRunning(false);
      computerUseEnabledRef.current = false;
      setComputerUseEnabled(false);
    } catch (error) {
      console.error("Failed to stop agent:", error);
      const errorMessage: ApiMessage = {
        role: ConversationRole.Agent,
        response: {
          type: "error",
          error: "Failed to stop agent",
        },
      };
      setMessages((prev) => [...prev, errorMessage]);
      throw error;
    }
  };

  const startSystemLock = async () => {
    if (isSystemLocked) return;
    console.log("🔒 Attempting to start system lock...");
    setIsSystemLocked(true);
  };

  const stopSystemLock = async () => {
    if (!isSystemLocked) return;
    console.log("🔓 Attempting to stop system lock...");
    setIsSystemLocked(false);
  };

  const handleEmergencyUnlock = async () => {
    await stopSystemLock();
    await stopAgent();
  };

  const sendMessage = async (message: string, screenshots?: string[]) => {
    if (!isAgentRunning) {
      await startAgent();
    }

    const userMessage: ApiMessage = {
      role: ConversationRole.User,
      response: {
        type: "content",
        content: message,
      },
    };

    const screenshotMessages: ApiMessage[] = (screenshots || []).map((screenshot, index) => ({
      role: ConversationRole.User,
      response: {
        type: "image",
        content: `Screenshot ${index + 1}`,
        imageUrl: screenshot,
      },
    }));

    const fileIndicatorMessages: ApiMessage[] = (attachedFiles || []).map((file) => ({
      role: ConversationRole.User,
      response: {
        type: "input_file",
        filename: file.name,
        file_data: "",
      },
    }));

    setMessages((prev) => [...prev, userMessage, ...screenshotMessages, ...fileIndicatorMessages]);

    const appContexts = toAdditionalAppContexts();

    clearAttached();
    await window.electronAPI.sendMessage(message, screenshots, {
      appContexts,
      files: attachedFiles,
    });
  };

  const newChat = async (): Promise<string> => {
    try {
      if (isAgentRunning) {
        await stopAgent();
      }

      clearSelectedAgent();

      const newConversationId = resetConversationId();

      await window.electronAPI.clearConversation();

      return newConversationId;
    } catch (error) {
      console.error("Failed to start new chat:", error);
      throw error;
    }
  };

  const handleNewChat = async () => {
    try {
      await newChat();
      setMessages([]);
      console.log("💬 New chat started - conversation cleared");
    } catch (error) {
      console.error("Failed to start new chat:", error);
    }
  };

  const clearSelectedAgent = () => {
    updateSelectedAgentId(null);
  };

  const resetAgentExecutionState = () => {
    setIsAgentRunning(false);
    setIsStreamingContent(false);
    isStreamingContentRef.current = false;
    setStreamingContent("");
    streamingContentRef.current = "";
    modelPresetRef.current = ModelPreset.smart;
  };

  const showPaywallAndStopAgent = async (source?: string) => {
    resetAgentExecutionState();
    await stopAgent();
    window.electronAPI?.focusWindow?.();
    openUpgradePaywall(source || "manual");
  };

  useEffect(() => {
    return initializeSettings((settings) => {
      setModelPresetProvider(settings.modelPreset);
      setCuModelPresetProvider(settings.cuModelPreset);
    });
  }, []);

  useEffect(() => {
    const handleAgentMessage = (message: ApiMessage) => {
      setMessages((prev) => [...prev, message]);
    };

    const handleAgentError = async (error: string) => {
      if (error.includes("429")) {
        stopSystemLock();
        console.log("🔒 System lock deactivated due to rate limit");
        await showPaywallAndStopAgent("rate_limit");
        return;
      }

      if (error.startsWith("API_KEY_MISSING:")) {
        resetAgentExecutionState();
        const provider = error.split(":")[1] as AIProvider;
        setPendingApiKeyProvider(provider);
        return;
      }

      resetAgentExecutionState();

      const errorMessage: ApiMessage = {
        role: ConversationRole.Agent,
        response: {
          type: "error",
          error: error,
        },
      };
      setMessages((prev) => [...prev, errorMessage]);
    };

    const handleAgentCompleted = async () => {
      console.log("🔍 handleAgentCompleted called!");

      setIsAgentRunning(false);
      setTimeout(async () => {
        setIsStreamingContent(false);
        isStreamingContentRef.current = false;
        setStreamingContent("");
        streamingContentRef.current = "";
        modelPresetRef.current = ModelPreset.smart;
      }, 0);
    };

    const handleContentStart = () => {
      setIsStreamingContent(true);
      isStreamingContentRef.current = true;
      setStreamingContent("");
      streamingContentRef.current = "";
    };

    const handleContentChunk = (content: string) => {
      setStreamingContent((prev) => prev + content);
      streamingContentRef.current = `${streamingContentRef.current}${content}`;
    };

    const handleContentComplete = (fullContent: string) => {
      DatadogLogger.info(`Agent completed and responded with ${fullContent.length} characters`);
      if (isStreamingContentRef.current && fullContent) {
        setStreamingContent(fullContent);
        streamingContentRef.current = fullContent;

        const contentMessage: ApiMessage = {
          role: ConversationRole.Agent,
          response: {
            type: "content",
            content: fullContent,
          },
        };
        setMessages((prev) => [...prev, contentMessage]);

        setTimeout(() => {
          setIsStreamingContent(false);
          isStreamingContentRef.current = false;
          setStreamingContent("");
          streamingContentRef.current = "";
        }, 0);
      }
    };

    window.electronAPI.onAgentMessage(handleAgentMessage);
    window.electronAPI.onAgentError(handleAgentError);
    window.electronAPI.onAgentCompleted(handleAgentCompleted);
    window.electronAPI.onAgentContentStart(handleContentStart);
    window.electronAPI.onAgentContentChunk(handleContentChunk);
    window.electronAPI.onAgentContentComplete(handleContentComplete);

    return () => {
      console.log("REMOVIG ALL LISTENERS");
      window.electronAPI.removeAllListeners();
    };
  }, [computerUseEnabledRef.current]);

  const value: AgentContextType = {
    isAgentRunning,
    setIsAgentRunning,
    currentProvider: computerUseEnabledRef.current ? cuModelPresetProvider : modelPresetProvider,
    setCurrentProvider: (provider: AIProvider) =>
      updateProvider(
        provider,
        computerUseEnabledRef.current,
        setModelPresetProvider,
        setCuModelPresetProvider
      ),
    modelPresetRef,
    isSystemLocked,
    setIsSystemLocked,
    computerUseEnabledRef,
    computerUseEnabled,
    setComputerUseEnabled: (enabled: boolean) => {
      computerUseEnabledRef.current = !!enabled;
      setComputerUseEnabled(!!enabled);
    },
    startAgent,
    stopAgent,
    getConversationId,
    resetConversationId,
    listConversations,
    openConversation,
    newChat,
    selectedAgentId,
    setSelectedAgentId: updateSelectedAgentId,
    selectedAgentIdRef,
    clearSelectedAgent,
    handleEmergencyUnlock,
    startSystemLock,
    stopSystemLock,
    messages,
    sendMessage,
    handleNewChat,
    streamingContent,
    isStreamingContent,
    draftMessage,
    setDraftMessage,
    showPaywallAndStopAgent,
  };

  return (
    <AgentContext.Provider value={value}>
      {children}
      <ApiKeyModal
        provider={pendingApiKeyProvider}
        onClose={() => setPendingApiKeyProvider(null)}
        onSaved={() => setPendingApiKeyProvider(null)}
      />
    </AgentContext.Provider>
  );
};
