import { ClickTrackingData } from "./types/click-tracking";

export enum ConversationRole {
  User = "user",
  Agent = "assistant",
  System = "system",
}

export enum ComputerActionType {
  LeftClick = "left_click",
  RightClick = "right_click",
  Click = "click",
  DoubleClick = "double_click",
  Scroll = "scroll",
  Type = "type",
  Keypress = "keypress",
  Move = "move",
  Drag = "drag",
  Wait = "wait",
  Screenshot = "screenshot",
  Key = "key",
}

export type ComputerAction = {
  type: ComputerActionType;
  x?: number;
  y?: number;
  text?: string;
  keys?: string[];
  button?: string;
  scrollX?: number;
  scrollY?: number;
  path?: Array<{ x: number; y: number }>;
  ms?: number;
  coordinate?: [number, number];
  duration?: number;
  milliseconds?: number;
  time?: number;
};

export type SafetyCheck = {
  message: string;
  acknowledged: boolean;
};

export type ComputerActionInvocation = {
  actionId: string;
  action: ComputerAction;
  pending_safety_checks?: SafetyCheck[];
};

export type ComputerActionResult = {
  actionId: string;
  success: boolean;
  screenshot?: string;
  error?: string;
  current_url?: string;
  acknowledged_safety_checks?: SafetyCheck[];
};

export type ContentResponse = {
  type: "content";
  content: string;
};

export type ImageResponse = {
  type: "image";
  content: string;
  imageUrl: string;
};

export type InputFileResponse = {
  type: "input_file";
  filename: string;
  file_data: string; // base64-encoded bytes
  mime_type?: string;
};

export type ErrorResponse = {
  type: "error";
  error: string;
};

export type FunctionCallResponse = {
  type: "function_call";
  call_id: string;
  name: string;
  arguments: FunctionArguments;
};

export type FunctionCallOutputResponse = {
  type: "function_call_output";
  call_id: string;
  output: FunctionOutput;
};

export type ComputerCallResponse = {
  type: "computer_call";
  call_id: string;
  action: ComputerAction;
  pending_safety_checks: SafetyCheck[];
};

export type ComputerCallOutputResponse = {
  type: "computer_call_output";
  call_id: string;
  acknowledged_safety_checks: SafetyCheck[];
  output: ComputerActionOutput;
};

export type AgentContentMessage = {
  role: ConversationRole.Agent;
  response: ContentResponse;
};

export type AgentImageMessage = {
  role: ConversationRole.Agent;
  response: ImageResponse;
};

export type UserFileMessage = {
  role: ConversationRole.User;
  response: InputFileResponse;
};

export type UserContentMessage = {
  role: ConversationRole.User;
  response: ContentResponse;
};

export type UserImageMessage = {
  role: ConversationRole.User;
  response: ImageResponse;
};

export type SystemMessage = {
  role: ConversationRole.System;
  response: ContentResponse;
};

export type FunctionCallMessage = {
  role: ConversationRole.Agent;
  response: FunctionCallResponse;
};

export type FunctionCallResultMessage = {
  role: ConversationRole.User;
  response: FunctionCallOutputResponse;
};

export type ComputerCallMessage = {
  role: ConversationRole.Agent;
  response: ComputerCallResponse;
};

export type ComputerCallResultMessage = {
  role: ConversationRole.User;
  response: ComputerCallOutputResponse;
};

export type ErrorMessage = {
  role: ConversationRole.Agent;
  response: ErrorResponse;
};

export type ApiMessage =
  | AgentContentMessage
  | AgentImageMessage
  | SystemMessage
  | UserContentMessage
  | UserImageMessage
  | UserFileMessage
  | ErrorMessage
  | FunctionCallMessage
  | FunctionCallResultMessage
  | ComputerCallMessage
  | ComputerCallResultMessage;

export type ComputerTool =
  | {
      type: "function";
      function: {
        name: string;
        description: string;
        parameters: {
          type?: "object";
          properties?: Record<string, unknown>;
          required?: string[];
          additionalProperties?: boolean;
        };
      };
    }
  | {
      type: "computer_use_preview";
      display_width: number;
      display_height: number;
      environment: string;
    };

export type APIResponse = {
  messages: ApiMessage[];
};

// Streaming types
export type StreamEventType =
  | "content_chunk"
  | "function_call"
  | "computer_call"
  | "error"
  | "done";

export type ContentChunkEvent = {
  type: "content_chunk";
  content: string;
};

export type FunctionCallEvent = {
  type: "function_call";
  data: FunctionCallResponse;
};

export type ComputerCallEvent = {
  type: "computer_call";
  data: ComputerCallResponse;
};

export type ErrorEvent = {
  type: "error";
  error: string;
};

export type DoneEvent = {
  type: "done";
};

export type StreamEvent =
  | ContentChunkEvent
  | FunctionCallEvent
  | ComputerCallEvent
  | ErrorEvent
  | DoneEvent;

// Callback for streaming responses
export type StreamCallback = (event: StreamEvent) => void;

export type ScreenDimensions = {
  width: number;
  height: number;
};

export type AgentConfig = {
  model?: string;
  systemPrompt?: string;
  showImages?: boolean;
  debug?: boolean;
  printSteps?: boolean;
};

export type UnknownObject = Record<string, unknown>;

export type FunctionArguments = UnknownObject;

export type FunctionOutput = unknown;

export type ComputerActionArguments = {
  x?: number;
  y?: number;
  text?: string;
  keys?: string[];
  button?: string;
  scrollX?: number;
  scrollY?: number;
  path?: Array<{ x: number; y: number }>;
  ms?: number;
} & UnknownObject;

export type ComputerActionOutput = {
  type: string;
  image_url?: string;
  current_url?: string;
} & UnknownObject;

export type APIRequestBody = {
  model: string;
  input: APIMessage[];
  tools?: ComputerTool[];
  truncation?: string;
  reasoning?: { effort: string };
};

// API Message format (what gets sent to OpenAI)
export type APIMessage = {
  role?: string; // function calls do not have a role
  content?: string;
  type?: string;
  name?: string;
  call_id?: string;
  arguments?: string;
  output?: unknown;
  action?: ComputerAction;
  pending_safety_checks?: SafetyCheck[];
  acknowledged_safety_checks?: SafetyCheck[];
};

// Agent creation types
export type UserId = string;

export interface CreateAgentParams {
  name: string;
  description?: string;
}

export interface CreateAgentWithVideoParamsRequest extends CreateAgentParams {
  externalVideoLink: string;
  clickCoordinates?: ClickTrackingData | null;
}

export interface CreateAgentWithTextParamsRequest extends CreateAgentParams {
  systemPrompt: string;
}

export interface CreateAgentResponse {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  userId: UserId;
  externalVideoLink: string;
  finishedUploadingAt?: Date;
  invalidatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type BaseId<T extends string> = string & { readonly __brand: T };

export type AgentId = BaseId<"AgentId">;
