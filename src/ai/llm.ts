import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { getInternalSetting } from "../../node-src/InternalSettings";
import { SETTINGS_KEYS } from "../../shared/types/settings";
import {
  APIResponse,
  StreamCallback,
  StreamEvent,
  ApiMessage,
  ConversationRole,
  ComputerTool,
  ComputerAction,
  ComputerCallResponse,
  FunctionCallResponse,
} from "../types";
import { AIProvider, CreateResponseOptions } from "../requests/types";

// ─── Error ──────────────────────────────────────────────────────────────────

export class ApiKeyMissingError extends Error {
  constructor(public readonly provider: AIProvider) {
    super(`API_KEY_MISSING:${provider}`);
    this.name = "ApiKeyMissingError";
  }
}

// ─── Key helpers ────────────────────────────────────────────────────────────

async function getKey(provider: AIProvider): Promise<string> {
  const settingKey =
    provider === AIProvider.Anthropic
      ? SETTINGS_KEYS.claudeApiKey
      : provider === AIProvider.OpenAI
      ? SETTINGS_KEYS.openaiApiKey
      : null;

  if (!settingKey) throw new ApiKeyMissingError(provider);

  const stored = await getInternalSetting(settingKey as any);
  if (stored) return stored as string;

  // Fallback: read from env.json bundled at build time (dev workflow)
  try {
    const env = require("../../env.json");
    const envKey =
      provider === AIProvider.Anthropic ? env.CLAUDE_API_KEY : env.OPENAI_API_KEY;
    if (envKey) return envKey as string;
  } catch {}

  throw new ApiKeyMissingError(provider);
}

// ─── Message conversion helpers ─────────────────────────────────────────────

type AnthropicMessage = Anthropic.MessageParam;

function base64FromDataUrl(dataUrl: string): string {
  const m = dataUrl.match(/^data:[^;]+;base64,(.+)$/);
  return m ? m[1] : dataUrl;
}

function toAnthropicMessages(messages: ApiMessage[]): AnthropicMessage[] {
  const out: AnthropicMessage[] = [];

  for (const msg of messages) {
    if (msg.role === ConversationRole.System) continue;

    const r = msg.response;
    const role: "user" | "assistant" =
      msg.role === ConversationRole.Agent ? "assistant" : "user";

    if (r.type === "content") {
      out.push({ role, content: r.content || " " });
    } else if (r.type === "image") {
      out.push({
        role,
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: "image/png",
              data: base64FromDataUrl(r.imageUrl),
            },
          } as any,
        ],
      });
    } else if (r.type === "function_call") {
      out.push({
        role: "assistant",
        content: [
          {
            type: "tool_use",
            id: r.call_id,
            name: r.name,
            input: r.arguments as any,
          } as any,
        ],
      });
    } else if (r.type === "function_call_output") {
      out.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: r.call_id,
            content:
              typeof r.output === "string"
                ? r.output
                : JSON.stringify(r.output),
          } as any,
        ],
      });
    } else if (r.type === "computer_call") {
      out.push({
        role: "assistant",
        content: [
          {
            type: "tool_use",
            id: r.call_id,
            name: "computer",
            input: toAnthropicComputerInput(r.action),
          } as any,
        ],
      });
    } else if (r.type === "computer_call_output") {
      const imageUrl = (r.output as any)?.image_url as string | undefined;
      out.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: r.call_id,
            content: imageUrl
              ? [
                  {
                    type: "image",
                    source: {
                      type: "base64",
                      media_type: "image/png",
                      data: base64FromDataUrl(imageUrl),
                    },
                  },
                ]
              : "Action completed",
          } as any,
        ],
      });
    }
  }

  // Anthropic requires alternating user/assistant turns. Merge consecutive same-role blocks.
  return mergeConsecutiveRoles(out);
}

function mergeConsecutiveRoles(msgs: AnthropicMessage[]): AnthropicMessage[] {
  const result: AnthropicMessage[] = [];
  for (const m of msgs) {
    const last = result[result.length - 1];
    if (last && last.role === m.role) {
      const lastContent = Array.isArray(last.content)
        ? last.content
        : [{ type: "text", text: last.content as string }];
      const nextContent = Array.isArray(m.content)
        ? m.content
        : [{ type: "text", text: m.content as string }];
      last.content = [...lastContent, ...nextContent] as any;
    } else {
      result.push({ ...m, content: m.content });
    }
  }
  return result;
}

function toAnthropicComputerInput(action: ComputerAction): Record<string, unknown> {
  const base: Record<string, unknown> = { action: action.type };
  if (action.coordinate != null) base.coordinate = action.coordinate;
  if (action.x != null && action.y != null && action.coordinate == null)
    base.coordinate = [action.x, action.y];
  if (action.text != null) base.text = action.text;
  if (action.keys != null) base.text = action.keys.join("+");
  if (action.scrollX != null || action.scrollY != null) {
    const sy = action.scrollY ?? 0;
    base.scroll_direction = sy > 0 ? "up" : sy < 0 ? "down" : "right";
    base.scroll_amount = Math.abs(sy || action.scrollX || 3);
  }
  if (action.path != null) base.path = action.path;
  if (action.ms != null) base.duration = action.ms;
  return base;
}

function toAnthropicTools(tools: ComputerTool[]): any[] {
  return tools.map((t) => {
    if (t.type === "computer_use_preview") {
      return {
        type: "computer_20250124",
        name: "computer",
        display_width_px: t.display_width,
        display_height_px: t.display_height,
        display_number: 1,
      };
    }
    return {
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters,
    };
  });
}

// ─── Anthropic ──────────────────────────────────────────────────────────────

async function runAnthropic(
  options: CreateResponseOptions
): Promise<APIResponse> {
  const apiKey = await getKey(AIProvider.Anthropic);
  const client = new Anthropic({ apiKey });

  const allMsgs = options.allMessages ?? [];
  const converted = toAnthropicMessages(allMsgs);
  const systemMsg = allMsgs.find((m) => m.role === ConversationRole.System);
  const systemText =
    systemMsg?.role === ConversationRole.System
      ? (systemMsg.response as any).content
      : undefined;

  const anthropicTools = toAnthropicTools(options.tools);
  const betas: string[] = options.computerUseEnabled
    ? ["computer-use-2025-01-24"]
    : [];

  if (options.stream && options.onStream) {
    return runAnthropicStreaming(
      client,
      options.model,
      converted,
      systemText,
      anthropicTools,
      betas,
      options.onStream,
      options.abortSignal
    );
  }

  const resp = await (client.beta.messages as any).create({
    model: options.model,
    max_tokens: 8096,
    ...(systemText ? { system: systemText } : {}),
    messages: converted,
    tools: anthropicTools.length > 0 ? anthropicTools : undefined,
    ...(betas.length > 0 ? { betas } : {}),
  });

  const messages: ApiMessage[] = [];
  for (const block of resp.content ?? []) {
    if (block.type === "text") {
      messages.push({
        role: ConversationRole.Agent,
        response: { type: "content", content: block.text },
      });
    } else if (block.type === "tool_use") {
      if (block.name === "computer") {
        messages.push({
          role: ConversationRole.Agent,
          response: {
            type: "computer_call",
            call_id: block.id,
            action: fromAnthropicComputerInput(block.input as any),
            pending_safety_checks: [],
          } as ComputerCallResponse,
        });
      } else {
        messages.push({
          role: ConversationRole.Agent,
          response: {
            type: "function_call",
            call_id: block.id,
            name: block.name,
            arguments: block.input as any,
          } as FunctionCallResponse,
        });
      }
    }
  }
  return { messages };
}

async function runAnthropicStreaming(
  client: Anthropic,
  model: string,
  messages: AnthropicMessage[],
  system: string | undefined,
  tools: any[],
  betas: string[],
  onStream: StreamCallback,
  signal?: AbortSignal
): Promise<APIResponse> {
  const collectedMessages: ApiMessage[] = [];

  type ToolAccumulator = { id: string; name: string; inputJson: string };
  let currentTool: ToolAccumulator | null = null;
  let currentText = "";

  const params: any = {
    model,
    max_tokens: 8096,
    messages,
    ...(system ? { system } : {}),
    tools: tools.length > 0 ? tools : undefined,
    stream: true,
  };

  const streamReq = betas.length > 0
    ? (client.beta.messages as any).stream(params, { headers: { "anthropic-beta": betas.join(",") } })
    : (client.messages as any).stream(params);

  if (signal) {
    signal.addEventListener("abort", () => streamReq.abort?.(), { once: true });
  }

  for await (const event of streamReq) {
    if (signal?.aborted) break;

    const type = event.type;

    if (type === "content_block_start") {
      const cb = event.content_block;
      if (cb.type === "tool_use") {
        currentTool = { id: cb.id, name: cb.name, inputJson: "" };
      }
    } else if (type === "content_block_delta") {
      const d = event.delta;
      if (d.type === "text_delta") {
        currentText += d.text;
        onStream({ type: "content_chunk", content: d.text });
      } else if (d.type === "input_json_delta") {
        if (currentTool) currentTool.inputJson += d.partial_json;
      }
    } else if (type === "content_block_stop") {
      if (currentTool) {
        let input: Record<string, unknown> = {};
        try { input = JSON.parse(currentTool.inputJson || "{}"); } catch {}

        if (currentTool.name === "computer") {
          const action = fromAnthropicComputerInput(input);
          const callResp: ComputerCallResponse = {
            type: "computer_call",
            call_id: currentTool.id,
            action,
            pending_safety_checks: [],
          };
          collectedMessages.push({ role: ConversationRole.Agent, response: callResp });
          onStream({ type: "computer_call", data: callResp });
        } else {
          const callResp: FunctionCallResponse = {
            type: "function_call",
            call_id: currentTool.id,
            name: currentTool.name,
            arguments: input,
          };
          collectedMessages.push({ role: ConversationRole.Agent, response: callResp });
          onStream({ type: "function_call", data: callResp });
        }
        currentTool = null;
      }
      if (currentText) {
        collectedMessages.push({
          role: ConversationRole.Agent,
          response: { type: "content", content: currentText },
        });
        currentText = "";
      }
    } else if (type === "message_stop") {
      onStream({ type: "done" });
    }
  }

  return { messages: collectedMessages };
}

function fromAnthropicComputerInput(input: Record<string, unknown>): ComputerAction {
  const actionType = (input.action as string) ?? "screenshot";
  const coord = (input.coordinate as [number, number]) ?? undefined;
  const base: ComputerAction = { type: actionType as any };
  if (coord) { base.coordinate = coord; base.x = coord[0]; base.y = coord[1]; }
  if (input.text != null) base.text = input.text as string;
  if (input.scroll_direction != null) {
    const dir = input.scroll_direction as string;
    const amt = (input.scroll_amount as number) ?? 3;
    base.scrollX = dir === "left" ? -amt : dir === "right" ? amt : 0;
    base.scrollY = dir === "up" ? amt : dir === "down" ? -amt : 0;
  }
  if (input.path != null) base.path = input.path as any;
  if (input.duration != null) base.ms = input.duration as number;
  return base;
}

// ─── OpenAI ─────────────────────────────────────────────────────────────────

function toOpenAIMessages(messages: ApiMessage[]): any[] {
  const out: any[] = [];
  for (const msg of messages) {
    const r = msg.response;
    if (msg.role === ConversationRole.System) {
      out.push({ role: "system", content: (r as any).content });
      continue;
    }
    const role = msg.role === ConversationRole.Agent ? "assistant" : "user";

    if (r.type === "content") {
      out.push({ role, content: r.content });
    } else if (r.type === "image") {
      out.push({
        role,
        content: [
          { type: "text", text: "Screenshot:" },
          {
            type: "image_url",
            image_url: { url: r.imageUrl, detail: "auto" },
          },
        ],
      });
    } else if (r.type === "function_call") {
      out.push({
        role: "assistant",
        tool_calls: [
          {
            id: r.call_id,
            type: "function",
            function: { name: r.name, arguments: JSON.stringify(r.arguments) },
          },
        ],
      });
    } else if (r.type === "function_call_output") {
      out.push({
        role: "tool",
        tool_call_id: r.call_id,
        content:
          typeof r.output === "string" ? r.output : JSON.stringify(r.output),
      });
    }
    // computer_call / computer_call_output: OpenAI chat doesn't use these natively.
    // Skip them; computer use with OpenAI is NYI.
  }
  return out;
}

function toOpenAITools(tools: ComputerTool[]): any[] {
  return tools
    .filter((t) => t.type === "function")
    .map((t) => ({
      type: "function",
      function: {
        name: (t as any).function.name,
        description: (t as any).function.description,
        parameters: (t as any).function.parameters,
      },
    }));
}

async function runOpenAI(options: CreateResponseOptions): Promise<APIResponse> {
  const apiKey = await getKey(AIProvider.OpenAI);
  const client = new OpenAI({ apiKey });

  const allMsgs = options.allMessages ?? [];
  const oaiMessages = toOpenAIMessages(allMsgs);
  const oaiTools = toOpenAITools(options.tools);

  if (options.stream && options.onStream) {
    return runOpenAIStreaming(client, options.model, oaiMessages, oaiTools, options.onStream, options.abortSignal);
  }

  const resp = await client.chat.completions.create({
    model: options.model,
    messages: oaiMessages,
    ...(oaiTools.length > 0 ? { tools: oaiTools } : {}),
  });

  const choice = resp.choices[0];
  const messages: ApiMessage[] = [];
  const cm = choice?.message;
  if (cm?.content) {
    messages.push({ role: ConversationRole.Agent, response: { type: "content", content: cm.content } });
  }
  for (const tc of cm?.tool_calls ?? []) {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(tc.function.arguments); } catch {}
    messages.push({
      role: ConversationRole.Agent,
      response: { type: "function_call", call_id: tc.id, name: tc.function.name, arguments: args } as FunctionCallResponse,
    });
  }
  return { messages };
}

async function runOpenAIStreaming(
  client: OpenAI,
  model: string,
  messages: any[],
  tools: any[],
  onStream: StreamCallback,
  signal?: AbortSignal
): Promise<APIResponse> {
  const collectedMessages: ApiMessage[] = [];
  let text = "";

  const stream = client.chat.completions.stream({
    model,
    messages,
    ...(tools.length > 0 ? { tools } : {}),
  });

  if (signal) {
    signal.addEventListener("abort", () => stream.abort(), { once: true });
  }

  for await (const chunk of stream) {
    if (signal?.aborted) break;
    const delta = chunk.choices[0]?.delta;
    if (delta?.content) {
      text += delta.content;
      onStream({ type: "content_chunk", content: delta.content });
    }
    for (const tc of delta?.tool_calls ?? []) {
      // accumulate tool calls — simplified: emit on stream finish
    }
  }

  const final = await stream.finalChatCompletion();
  const cm = final.choices[0]?.message;

  if (cm?.content) {
    collectedMessages.push({ role: ConversationRole.Agent, response: { type: "content", content: cm.content } });
  }
  for (const tc of cm?.tool_calls ?? []) {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(tc.function.arguments); } catch {}
    const fr: FunctionCallResponse = { type: "function_call", call_id: tc.id, name: tc.function.name, arguments: args };
    collectedMessages.push({ role: ConversationRole.Agent, response: fr });
    onStream({ type: "function_call", data: fr });
  }

  onStream({ type: "done" });
  return { messages: collectedMessages };
}

// ─── Public entry point ─────────────────────────────────────────────────────

export async function createResponse(
  options: CreateResponseOptions
): Promise<APIResponse> {
  const provider = options.provider ?? AIProvider.Anthropic;

  if (provider === AIProvider.Anthropic) {
    return runAnthropic(options);
  }

  if (provider === AIProvider.OpenAI) {
    return runOpenAI(options);
  }

  // Gemini: not yet implemented — fall back to Anthropic if key exists, else throw
  throw new Error(
    "Gemini provider is not yet implemented. Use Anthropic or OpenAI."
  );
}
