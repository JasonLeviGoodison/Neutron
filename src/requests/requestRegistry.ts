import { RequestType } from "./api-types";
import { AIProvider } from "./types";

export interface ProviderConfig {
  provider: AIProvider;
  model?: string;
  useComputerUse?: boolean;
}

export const urlMap: Record<RequestType, string> = {
  [RequestType.Chat]: "/api/chat",
  [RequestType.GetAccountAgents]: "/api/agents/get",
  [RequestType.CreateAgent]: "/api/agents/create",
  [RequestType.GetVideoUploadUrl]: "/api/video/get-signed-url",
  [RequestType.DeleteAgent]: "/api/agents/delete",
  [RequestType.GenerateEmbedding]: "/api/embeddings/generate",
  [RequestType.GetUserTier]: "/api/users/tier",
  [RequestType.SaveOnboardingProfile]: "/api/onboarding/save-profile",
  [RequestType.ClassifyImages]: "/api/vision/classify",
  [RequestType.GetUserConfig]: "/api/users/config/get",
  [RequestType.UpdateUserConfig]: "/api/users/config/update",
  [RequestType.GetUserPreferences]: "/api/users/preferences/get",
  [RequestType.UpdateUserPreferences]: "/api/users/preferences/update",
  [RequestType.GetDeepgramToken]: "/api/voice/deepgram/token",
  [RequestType.ConversationsList]: "/api/conversations/list",
  [RequestType.ConversationGet]: "/api/conversations/get",
  [RequestType.PromotionsDowngradeFree]: "/api/promotions/downgrade-free",
};
