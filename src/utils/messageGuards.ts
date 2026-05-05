import { ApiMessage, ConversationRole, SafetyCheck } from "../types";

// Type guards for AgentMessage variants

export function isAssistantContentMessage(msg: ApiMessage): msg is ApiMessage & {
  role: ConversationRole.Agent;
  response: { type: "content"; content: string };
} {
  return (
    msg?.role === ConversationRole.Agent &&
    !!msg?.response &&
    msg.response.type === "content" &&
    typeof msg.response.content === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isFunctionCallMessage(
  item: unknown
): item is (ApiMessage & { response: { type: "function_call" } }) | { type: "function_call" } {
  if (!isRecord(item)) return false;
  const type = (item as Record<string, unknown>)["type"];
  const response = (item as Record<string, unknown>)["response"] as
    | Record<string, unknown>
    | undefined;
  const responseType = response?.["type"] as unknown;
  return type === "function_call" || responseType === "function_call";
}

export function isComputerCallMessage(
  item: unknown
): item is (ApiMessage & { response: { type: "computer_call" } }) | { type: "computer_call" } {
  if (!isRecord(item)) return false;
  const type = (item as Record<string, unknown>)["type"];
  const response = (item as Record<string, unknown>)["response"] as
    | Record<string, unknown>
    | undefined;
  const responseType = response?.["type"] as unknown;
  return type === "computer_call" || responseType === "computer_call";
}

export function isToolCallMessage(item: unknown): boolean {
  return isFunctionCallMessage(item) || isComputerCallMessage(item);
}

export function isFunctionCallOutputMessage(
  msg: ApiMessage
): msg is ApiMessage & { response: { type: "function_call_output" } } {
  return msg?.response?.type === "function_call_output";
}

export function isComputerCallOutputMessage(
  msg: ApiMessage
): msg is ApiMessage & { response: { type: "computer_call_output" } } {
  return msg?.response?.type === "computer_call_output";
}

export function isUserMessage(
  msg: ApiMessage
): msg is ApiMessage & { role: ConversationRole.User } {
  return msg?.role === ConversationRole.User;
}

// Utility to detect assistant content-like items that may come in raw or wrapped formats
export function isAssistantContentLike(item: unknown): boolean {
  if (!isRecord(item)) return false;
  const type = (item as Record<string, unknown>)["type"];
  const response = (item as Record<string, unknown>)["response"] as
    | Record<string, unknown>
    | undefined;
  const responseType = response?.["type"] as unknown;
  return type === "message" || responseType === "content";
}

// Normalizers / extractors to avoid unsafe union property access

export function extractFunctionCall(
  item: unknown
): { name: string; callId: string; rawArgs: unknown } | null {
  if (!isFunctionCallMessage(item)) return null;
  let name: string | undefined;
  let callId: string | undefined;
  let rawArgs: unknown;

  if (isRecord(item)) {
    const rec = item as Record<string, unknown>;
    if ("name" in rec) name = rec["name"] as string | undefined;
    if ("call_id" in rec) callId = rec["call_id"] as string | undefined;
    if ("arguments" in rec) rawArgs = rec["arguments"] as unknown;
    const resp = rec["response"] as Record<string, unknown> | undefined;
    if (resp) {
      if (name === undefined && "name" in resp) name = resp["name"] as string | undefined;
      if (callId === undefined && "call_id" in resp) callId = resp["call_id"] as string | undefined;
      if (rawArgs === undefined && "arguments" in resp) rawArgs = resp["arguments"] as unknown;
    }
  }

  if (!name || !callId) return null;
  return { name, callId, rawArgs };
}

export function extractComputerCall(item: unknown): {
  action: unknown;
  callId: string;
  pendingChecks: SafetyCheck[];
} | null {
  if (!isComputerCallMessage(item)) return null;

  let action: unknown;
  let callId: string | undefined;
  let pendingChecksRaw: unknown[] = [];

  if (isRecord(item)) {
    const rec = item as Record<string, unknown>;
    if ("action" in rec) action = rec["action"] as unknown;
    if ("call_id" in rec) callId = rec["call_id"] as string | undefined;
    if ("pending_safety_checks" in rec && Array.isArray(rec["pending_safety_checks"])) {
      pendingChecksRaw = rec["pending_safety_checks"] as unknown[];
    }
    const resp = rec["response"] as Record<string, unknown> | undefined;
    if (resp) {
      if (action === undefined && "action" in resp) action = resp["action"] as unknown;
      if (callId === undefined && "call_id" in resp) callId = resp["call_id"] as string | undefined;
      if (
        pendingChecksRaw.length === 0 &&
        "pending_safety_checks" in resp &&
        Array.isArray(resp["pending_safety_checks"])
      ) {
        pendingChecksRaw = resp["pending_safety_checks"] as unknown[];
      }
      const ca = resp["computerAction"] as Record<string, unknown> | undefined;
      if (action === undefined && ca) {
        if ("action" in ca) action = ca["action"] as unknown;
        if (callId === undefined && "call_id" in ca) callId = ca["call_id"] as string | undefined;
        if (pendingChecksRaw.length === 0 && "pending_safety_checks" in ca) {
          const pcs = ca["pending_safety_checks"] as unknown;
          if (Array.isArray(pcs)) pendingChecksRaw = pcs as unknown[];
        }
      }
    }
  }

  const pendingChecks: SafetyCheck[] = (pendingChecksRaw as unknown[]).map((c) => {
    const rec = isRecord(c) ? (c as Record<string, unknown>) : {};
    const message = rec["message"] as string | undefined;
    const acknowledged = Boolean(rec["acknowledged"]);
    return { message: message ?? String(c ?? ""), acknowledged };
  });

  if (!callId) return null;
  return { action, callId, pendingChecks };
}

export function normalizeComputerAction(action: unknown): {
  actionType: string;
  actionArgs: Record<string, any>;
} {
  const obj = action && typeof action === "object" ? (action as Record<string, any>) : {};
  const actionType = String((obj as any).type || "");
  const actionArgs: Record<string, any> = { ...obj };
  delete actionArgs.type;
  return { actionType, actionArgs };
}
