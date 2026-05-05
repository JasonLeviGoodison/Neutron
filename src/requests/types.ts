import { OS } from "../computer";
import { APIUserMessage } from "../agent";
import {
  ComputerTool,
  CreateAgentWithVideoParamsRequest,
  CreateAgentWithTextParamsRequest,
  AgentId,
  ApiMessage,
  StreamCallback,
} from "../types";

export type MouseButton = "left" | "right" | "middle";

export interface AdditionalAppContext {
  windowTitles?: string[];
  appNames?: string[];
  textContent?: string;
  selectedText?: string;
  clipboardText?: string;
}

export interface RunningAppInfo {
  appName: string;
  windowTitle: string;
  appIcon: string;
  textContent: string;
  browserUrl?: string;
}

export type CreateResponseOptions = {
  model: string;
  tools: ComputerTool[];
  truncation?: string;
  provider?: AIProvider;
  abortSignal?: AbortSignal;
  userMessages: APIUserMessage[];
  allMessages?: import("../types").ApiMessage[];
  conversationId?: string;
  agentId?: AgentId;
  os?: OS;
  stream?: boolean;
  onStream?: StreamCallback;
  additionalAppContext?: AdditionalAppContext;
  additionalAppContexts?: AdditionalAppContext[];
  computerUseEnabled?: boolean;
};

export enum AIProvider {
  OpenAI = "openai",
  Anthropic = "anthropic",
  Gemini = "gemini",
}

export interface Profile {
  sub: string;
  picture: string;
}

export interface CustomAgent {
  id: string;
  name: string;
  description?: string;
  createdAt: Date;
  prompt: string;
}

export type CreateAgentRequest =
  | CreateAgentWithVideoParamsRequest
  | CreateAgentWithTextParamsRequest;

export interface Agent {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  userId: string;
  externalVideoLink: string;
  finishedUploadingAt?: Date;
  invalidatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface GetAccountAgentsRequest {
  // Empty for now - gets agents for the authenticated user
}

export interface GetAccountAgentsResponse {
  agents: Agent[];
}

export interface GetVideoUploadUrlRequest {
  filename: string;
  contentType: string;
}

export interface GetVideoUploadUrlResponse {
  signedUrl: string;
}

export interface DeleteAgentRequest {
  agentId: AgentId;
}

export interface DeleteAgentResponse {
  success: boolean;
}

export interface EmbeddingRequest {
  content?: string; // Raw text content
  fileContent?: string; // Base64 encoded file content
  fileName?: string; // Original filename for type detection
  contentType?: string; // Override content type detection
}

export interface EmbeddingResponse {
  success: boolean;
  embedding?: number[]; // Float array of embeddings
  contentType: string; // Detected/specified content type
  processingTime?: number; // Processing time in ms
  chunkCount: number; // Number of chunks processed
  error?: string; // Error message if failed
}

export type ClassifyImagesRequest = {
  images: string[];
};

export type ClassifyImagesResponse = {
  classification: string;
};

// User tier/profile types
export interface UserInfoResponse {
  id: string;
  externalId: string;
  createdAt: string | Date;
  updatedAt?: string | Date;
}

export interface TierInfoResponse {
  id: string;
  name: string;
  includedMessagesPerMonth: number;
  overagePricePerMessage: string;
}

export interface UsageInfoResponse {
  messageCount: number;
  period: string;
  lastUpdated: Date | string;
}

export interface UserTierResponse {
  user: UserInfoResponse;
  tier: TierInfoResponse;
  usage: UsageInfoResponse;
}

export interface UserConfigGetRequest {}

export interface UserConfigGetResponse {
  analyzeScreenshots: boolean;
  indexFileSystem: boolean;
}

export interface UserConfigUpdateRequest {
  analyzeScreenshots?: boolean;
  indexFileSystem?: boolean;
}

export interface UserConfigUpdateResponse {
  success: boolean;
}

export interface UserPreferencesGetRequest {}

export interface UserPreferencesGetResponse {
  preferencesPrompt: string;
}

export interface UserPreferencesUpdateRequest {
  preferencesPrompt: string;
}

export interface UserPreferencesUpdateResponse {
  success: boolean;
}

export interface DeepgramTokenRequest {}

export interface DeepgramTokenResponse {
  token: string;
  expiresAt: string;
  socketUrl: string;
}

export interface DeepgramTokenError {
  error: string;
  code?: string;
}

export interface ConversationsListRequest {
  page: number;
  pageSize: number;
}

export interface ConversationSummaryResponse {
  id: string;
  title: string;
  updatedAt: string;
  numMessages: number;
}

export interface ConversationsListResponse {
  items: ConversationSummaryResponse[];
  total: number;
}

export interface ConversationGetRequest {
  id: string;
}

export interface ConversationGetResponse {
  id: string;
  title: string;
  updatedAt: string;
  messages: ApiMessage[];
}
