import {
  GetAccountAgentsRequest,
  GetAccountAgentsResponse,
  CreateAgentRequest,
  GetVideoUploadUrlRequest,
  GetVideoUploadUrlResponse,
  DeleteAgentRequest,
  DeleteAgentResponse,
  EmbeddingRequest,
  EmbeddingResponse,
  ClassifyImagesRequest,
  ClassifyImagesResponse,
  UserConfigGetRequest,
  UserConfigGetResponse,
  UserConfigUpdateRequest,
  UserConfigUpdateResponse,
  UserPreferencesGetRequest,
  UserPreferencesGetResponse,
  CreateResponseOptions,
  UserPreferencesUpdateRequest,
  UserPreferencesUpdateResponse,
  UserTierResponse,
  DeepgramTokenRequest,
  DeepgramTokenResponse,
} from "./types";
import { APIResponse, CreateAgentResponse } from "../types";
import {
  ConversationsListRequest,
  ConversationsListResponse,
  ConversationGetRequest,
  ConversationGetResponse,
} from "./types";

export enum RequestType {
  Chat = "chat",
  GetAccountAgents = "getAccountAgents",
  CreateAgent = "createAgent",
  GetVideoUploadUrl = "getVideoUploadUrl",
  DeleteAgent = "deleteAgent",
  GenerateEmbedding = "generateEmbedding",
  GetUserTier = "getUserTier",
  SaveOnboardingProfile = "saveOnboardingProfile",
  ClassifyImages = "classifyImages",
  GetUserConfig = "getUserConfig",
  UpdateUserConfig = "updateUserConfig",
  GetUserPreferences = "getUserPreferences",
  UpdateUserPreferences = "updateUserPreferences",
  GetDeepgramToken = "getDeepgramToken",
  ConversationsList = "conversationsList",
  ConversationGet = "conversationGet",
  PromotionsDowngradeFree = "promotionsDowngradeFree",
}

export type RequestMap = {
  [RequestType.Chat]: {
    request: CreateResponseOptions;
    response: APIResponse;
  };
  [RequestType.GetAccountAgents]: {
    request: GetAccountAgentsRequest;
    response: GetAccountAgentsResponse;
  };
  [RequestType.CreateAgent]: {
    request: CreateAgentRequest;
    response: CreateAgentResponse;
  };
  [RequestType.GetVideoUploadUrl]: {
    request: GetVideoUploadUrlRequest;
    response: GetVideoUploadUrlResponse;
  };
  [RequestType.DeleteAgent]: {
    request: DeleteAgentRequest;
    response: DeleteAgentResponse;
  };
  [RequestType.GenerateEmbedding]: {
    request: EmbeddingRequest;
    response: EmbeddingResponse;
  };
  [RequestType.GetUserTier]: {
    request: {};
    response: UserTierResponse;
  };
  [RequestType.SaveOnboardingProfile]: {
    request: { firstName: string; lastName: string; work: string };
    response: { success: boolean };
  };
  [RequestType.ClassifyImages]: {
    request: ClassifyImagesRequest;
    response: ClassifyImagesResponse;
  };
  [RequestType.GetUserConfig]: {
    request: UserConfigGetRequest;
    response: UserConfigGetResponse;
  };
  [RequestType.UpdateUserConfig]: {
    request: UserConfigUpdateRequest;
    response: UserConfigUpdateResponse;
  };
  [RequestType.GetUserPreferences]: {
    request: UserPreferencesGetRequest;
    response: UserPreferencesGetResponse;
  };
  [RequestType.UpdateUserPreferences]: {
    request: UserPreferencesUpdateRequest;
    response: UserPreferencesUpdateResponse;
  };
  [RequestType.GetDeepgramToken]: {
    request: DeepgramTokenRequest;
    response: DeepgramTokenResponse;
  };
  [RequestType.ConversationsList]: {
    request: ConversationsListRequest;
    response: ConversationsListResponse;
  };
  [RequestType.ConversationGet]: {
    request: ConversationGetRequest;
    response: ConversationGetResponse;
  };
  [RequestType.PromotionsDowngradeFree]: {
    request: {};
    response: { success: boolean };
  };
};
