import { Computer, OS } from "./computer";
import { checkBlocklistedUrl } from "./utils";
import {
  ApiMessage,
  ConversationRole,
  ComputerTool,
  UserContentMessage,
  UserImageMessage,
  UserFileMessage,
  FunctionCallResultMessage,
  ComputerCallResultMessage,
  AgentId,
  APIResponse,
} from "./types";
import { AIProvider, AdditionalAppContext } from "./requests/types";
import { createResponse } from "./ai/llm";
import { v4 as uuidv4 } from "uuid";
import {
  isAssistantContentLike,
  isComputerCallMessage,
  isFunctionCallMessage,
  isToolCallMessage,
  isUserMessage,
  isFunctionCallOutputMessage,
  isComputerCallOutputMessage,
  extractFunctionCall,
  extractComputerCall,
  normalizeComputerAction,
} from "./utils/messageGuards";
import Logger from "electron-log/src";
import { executeIntegrationTool } from "./agent/executors";
import { FunctionCallName } from "./types/toolCalls";

export type SafetyCheckCallback = (message: string) => boolean;
export type MessageStreamCallback = (message: ApiMessage) => void;
export type ContentStreamCallback = (content: string) => void;

export interface AgentOptions {
  model: string;
  provider: AIProvider;
  computer?: Computer;
  tools?: ComputerTool[];
  acknowledgeSafetyCheckCallback?: SafetyCheckCallback;
  systemPrompt?: string;
  messageStreamCallback?: MessageStreamCallback;
  contentStreamCallback?: ContentStreamCallback;
  conversationId?: string;
  computerUseEnabled?: boolean;
  selectedAgentId?: AgentId;
  streamingEnabled?: boolean;
}

interface StreamingSession {
  onContentChunk: (content: string) => void;
  onFunctionCall: (data: import("./types").FunctionCallResponse) => void;
  onComputerCall: (data: import("./types").ComputerCallResponse) => void;
  onDone: () => void;
  reset: () => void;
}

export type APIUserMessage =
  | UserContentMessage
  | UserImageMessage
  | UserFileMessage
  | FunctionCallResultMessage
  | ComputerCallResultMessage;

export class Agent {
  public model: string;
  public computer: Computer | null;
  public tools: ComputerTool[];
  public printSteps: boolean;
  public debug: boolean;
  public showImages: boolean;
  public acknowledgeSafetyCheckCallback: SafetyCheckCallback;
  public systemPrompt: string;
  public messageStreamCallback?: MessageStreamCallback;
  public contentStreamCallback?: ContentStreamCallback;
  public hasAttachedFiles: boolean = false;
  public provider: AIProvider;
  public isRunning: boolean = false;
  public conversationId: string;
  private abortController?: AbortController;
  public computerUseEnabled: boolean;
  public selectedAgentId?: AgentId;
  public streamingEnabled: boolean = true;

  constructor(options: AgentOptions) {
    if (!options.provider || !options.model) {
      throw new Error("Provider and model are required");
    }

    this.model = options.model;
    this.provider = options.provider;

    this.computer = options.computer || null;
    this.tools = options.tools ? [...options.tools] : [];
    this.printSteps = true;
    this.debug = false;
    this.showImages = false;
    this.acknowledgeSafetyCheckCallback = options.acknowledgeSafetyCheckCallback || (() => false);
    this.messageStreamCallback = options.messageStreamCallback;
    this.contentStreamCallback = options.contentStreamCallback;

    this.conversationId = options.conversationId || uuidv4();
    this.computerUseEnabled = options.computerUseEnabled || false;
    this.selectedAgentId = options.selectedAgentId;

    const shouldDisableStreaming = this.provider === AIProvider.OpenAI && this.computerUseEnabled;
    this.streamingEnabled = shouldDisableStreaming ? false : options.streamingEnabled !== false;

    if (shouldDisableStreaming) {
      console.log("🔄 Streaming disabled for OpenAI + Computer Use (not yet supported)");
    }

    if (this.computer && options.computerUseEnabled !== false) {
      const dimensions = this.computer.getDimensions();
      this.tools.push({
        type: "computer_use_preview",
        display_width: dimensions.width,
        display_height: dimensions.height,
        environment: this.computer.getEnvironment(),
      });
    }
  }

  /**
   * Prepare the sequence of user messages and contextual inputs to send to the model
   * by backtracking over prior tool outputs and optionally attaching a screenshot
   * when computer use is disabled.
   */
  private async prepareUserMessages(messagesWithSystem: ApiMessage[]): Promise<APIUserMessage[]> {
    const userMessages: APIUserMessage[] = [];
    const lastMessage = messagesWithSystem[messagesWithSystem.length - 1];

    if (isUserMessage(lastMessage)) {
      for (let i = messagesWithSystem.length - 1; i >= 0; i--) {
        const message = messagesWithSystem[i];
        if (isUserMessage(message)) {
          console.log("Adding user message", message);
          userMessages.unshift(message as APIUserMessage);
        } else {
          break;
        }
      }
    } else {
      for (let i = messagesWithSystem.length - 1; i >= 0; i--) {
        const message = messagesWithSystem[i];
        if (isFunctionCallOutputMessage(message) || isComputerCallOutputMessage(message)) {
          userMessages.unshift(message as APIUserMessage);
        } else {
          break;
        }
      }
    }

    if (!this.computerUseEnabled && !this.hasAttachedFiles) {
      try {
        const screenshotBase64 = await this.computer.screenshot();
        userMessages.push({
          role: ConversationRole.User,
          response: {
            type: "image",
            content: "Current screen context",
            imageUrl: `data:image/png;base64,${screenshotBase64}`,
          },
        });
        this.debugPrint("[Agent] Added screenshot context for non-computer-use mode");
      } catch (error) {
        console.warn("[Agent] Failed to take screenshot for context:", error);
      }
    }

    return userMessages;
  }

  /**
   * Decide whether to continue the agent loop.
   * Continue only when there are pending tool/computer calls and no final content yet.
   */
  private shouldContinueLoop(response: APIResponse): boolean {
    const hasFunctionCalls = response.messages.some(
      (msg) => msg.response.type === "function_call" || msg.response.type === "computer_call"
    );
    const hasContent = response.messages.some(
      (msg) => msg.role === ConversationRole.Agent && msg.response.type === "content"
    );
    this.debugPrint(`[Agent] Has function calls: ${hasFunctionCalls}`);
    this.debugPrint(`[Agent] Has content: ${hasContent}`);

    return hasFunctionCalls;
  }

  /**
   * Handle tool/computer call messages by invoking handleItem and emitting results.
   */
  private async handleToolMessages(
    items: ApiMessage[],
    emit: (message: ApiMessage) => void
  ): Promise<void> {
    for (const item of items) {
      if (isToolCallMessage(item)) {
        const handled = await this.handleItem(item);
        for (const handledMessage of handled) {
          emit(handledMessage);
        }
      }
    }
  }

  /**
   * Create a streaming session that encapsulates content buffering and emission.
   */
  private createStreamingSession(emit: (message: ApiMessage) => void): StreamingSession {
    let bufferedContent = "";
    let isStreaming = false;

    const finalizeIfNeeded = () => {
      if (isStreaming && bufferedContent) {
        emit({
          role: ConversationRole.Agent,
          response: { type: "content", content: bufferedContent },
        });
      }
    };

    return {
      onContentChunk: (content: string) => {
        if (!isStreaming) isStreaming = true;
        bufferedContent += content;
        this.contentStreamCallback?.(content);
      },
      onFunctionCall: (data) => {
        finalizeIfNeeded();
        bufferedContent = "";
        isStreaming = false;
        emit({ role: ConversationRole.Agent, response: data });
      },
      onComputerCall: (data) => {
        finalizeIfNeeded();
        bufferedContent = "";
        isStreaming = false;
        emit({ role: ConversationRole.Agent, response: data });
      },
      onDone: () => {
        finalizeIfNeeded();
        bufferedContent = "";
        isStreaming = false;
      },
      reset: () => {
        bufferedContent = "";
        isStreaming = false;
      },
    };
  }

  private async buildAdditionalAppContext(): Promise<AdditionalAppContext | undefined> {
    try {
      if (!this.computer) return undefined;
      const getter = this.computer.getFrontmostAppInfo;
      if (typeof getter !== "function") return undefined;

      const info = await getter.call(this.computer);
      const appName = info?.appName || "";
      const windowTitle = info?.windowTitle || "";
      const textContent = info?.textContent || "";
      let selectedText = null;
      let clipboardText = null;

      try {
        selectedText = (await this.computer.getSelectedText()) || null;
        clipboardText = (await this.computer.getClipboardText()) || null;
      } catch {}

      const context: AdditionalAppContext = {};
      if (appName) context.appNames = [appName];
      if (windowTitle) context.windowTitles = [windowTitle];
      if (textContent) context.textContent = textContent;
      if (selectedText) context.selectedText = selectedText;
      if (clipboardText) context.clipboardText = clipboardText;
      return context;
    } catch (error) {
      this.debugPrint("[Agent] Failed to build additional app context:", error);
      return undefined;
    }
  }
  private debugPrint(...args: unknown[]) {
    if (this.debug) {
      // Pretty print, fallback to console.log
      if (typeof window === "undefined" && typeof require === "function") {
        try {
          // Node.js: use util.inspect for pretty print
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const util = require("util");
          console.log(util.inspect(args, { depth: 5, colors: true }));
        } catch {
          console.log(...args);
        }
      } else {
        console.log(...args);
      }
    }
  }

  /**
   * Handle a single item (message or function/computer call).
   * Returns an array of AgentMessage(s) to append to the conversation.
   */
  async handleItem(item: any): Promise<any[]> {
    console.log("[Agent] handleItem called with item:", JSON.stringify(item, null, 2));

    // Message from assistant (content)
    if (isAssistantContentLike(item)) {
      const content =
        item.type === "message" ? item.content?.[0]?.text ?? "" : item.response?.content ?? "";
      if (this.printSteps && content) {
        console.log("[Agent] Assistant message content:", content);
      }
      return [];
    }

    // Function call (supports both direct and response wrapped formats)
    if (isFunctionCallMessage(item)) {
      const extracted = extractFunctionCall(item);
      const name = extracted?.name;
      const callId = extracted?.callId;
      const rawArgs = extracted?.rawArgs as any;

      let args: Record<string, any> = {};
      try {
        args = typeof rawArgs === "string" ? JSON.parse(rawArgs) : rawArgs || {};
      } catch (err) {
        console.warn("[Agent] Failed to parse function call arguments:", err, rawArgs);
        args = {};
      }

      if (this.printSteps) {
        console.log(`[Agent] Function call: ${name}(${JSON.stringify(args)})`);
      }

      // Convert snake_case function names to camelCase for method calling
      const convertToCamelCase = (str: string): string => {
        return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      };

      const methodName = convertToCamelCase(name);
      let result: any = "success";

      if (this.computer && typeof (this.computer as any)[methodName] === "function") {
        console.log(
          `[Agent] Invoking computer method: ${methodName} with args:`,
          ...Object.values(args)
        );
        try {
          result = await (this.computer as any)[methodName](...Object.values(args));
          console.log(`[Agent] Method ${methodName} returned:`, result);
          // If the result is undefined or null, use "success" as fallback
          if (result === undefined || result === null) {
            result = "success";
          }
        } catch (error) {
          console.error(`[Agent] Error calling method ${methodName}:`, error);
          result = `Error: ${error instanceof Error ? error.message : String(error)}`;
        }
      } else if (
        name === "os_calendar_add_event" ||
        name === "os_calendar_list_events" ||
        name === "os_reminders_add" ||
        name === "os_reminders_list"
      ) {
        result = await executeIntegrationTool(name as FunctionCallName, args, this.computer);
      } else {
        console.warn(`[Agent] Method ${methodName} not found on computer object`);
        result = `Error: Method ${methodName} not found on computer object`;
      }

      const outputMsg = {
        role: ConversationRole.Agent, // Changed back to Agent role to fix API error
        response: {
          type: "function_call_output",
          call_id: callId,
          output: result,
        },
      };
      console.log("[Agent] Returning function_call_output:", outputMsg);
      return [outputMsg];
    }

    // Computer call (modern format)
    if (isComputerCallMessage(item)) {
      const extracted = extractComputerCall(item);
      const action = extracted?.action;
      const callId = extracted?.callId;
      const pendingChecks = extracted?.pendingChecks || [];

      const { actionType, actionArgs } = normalizeComputerAction(action);

      if (this.printSteps) {
        console.log(`[Agent] Computer call: ${actionType}(${JSON.stringify(actionArgs)})`);
      }

      if (!this.computer) {
        console.error("[Agent] No computer instance available for computer_call");
        throw new Error("No computer instance available for computer_call");
      }

      // Check if agent has been stopped before executing action
      if (!this.isRunning || this.abortController?.signal.aborted) {
        console.log("[Agent] Computer action aborted - agent was stopped");
        throw new Error("Agent execution was stopped");
      }

      // Run the action - handle all cases in switch statement
      switch (actionType) {
        case "click": {
          const x = actionArgs.x || 0;
          const y = actionArgs.y || 0;
          const button = actionArgs.button || "left";

          // Handle browser navigation buttons by converting to keyboard shortcuts
          if (button === "back") {
            console.log(`[Agent] Converting back button to keyboard shortcut`);
            await this.computer.keypress(["cmd", "left"]);
            break;
          } else if (button === "forward") {
            console.log(`[Agent] Converting forward button to keyboard shortcut`);
            await this.computer.keypress(["cmd", "right"]);
            break;
          } else if (button === "refresh" || button === "reload") {
            console.log(`[Agent] Converting refresh button to keyboard shortcut`);
            await this.computer.keypress(["cmd", "r"]);
            break;
          }

          console.log(`[Agent] Calling: click(${x}, ${y}, ${button})`);
          await this.computer.click(x, y, button);
          break;
        }
        case "double_click": {
          // Handle both Anthropic format (coordinate array) and openai format (x, y)
          // TODO change this into 1 handler
          let x, y;
          if (actionArgs.coordinate) {
            // Anthropic format: coordinate array
            [x, y] = actionArgs.coordinate;
          } else {
            // Legacy format: x, y properties
            x = actionArgs.x || 0;
            y = actionArgs.y || 0;
          }
          console.log(`[Agent] Calling: doubleClick(${x}, ${y})`);
          await this.computer.doubleClick(x, y);
          break;
        }
        case "scroll": {
          // Handle both Anthropic format and legacy format
          let x, y, scrollX, scrollY;

          if (actionArgs.coordinate) {
            // Anthropic format: coordinate array + scroll_direction + scroll_amount
            [x, y] = actionArgs.coordinate;
            const direction = actionArgs.scroll_direction || "down";
            const amount = actionArgs.scroll_amount || 3;

            // Convert direction and amount to scrollX/scrollY
            switch (direction.toLowerCase()) {
              case "up":
                scrollX = 0;
                scrollY = amount;
                break;
              case "down":
                scrollX = 0;
                scrollY = -amount;
                break;
              case "left":
                scrollX = amount;
                scrollY = 0;
                break;
              case "right":
                scrollX = -amount;
                scrollY = 0;
                break;
              default:
                scrollX = 0;
                scrollY = amount; // Default to down
            }
          } else {
            // Legacy format: x, y, scrollX, scrollY
            x = actionArgs.x || 0;
            y = actionArgs.y || 0;
            scrollX = actionArgs.scrollX || actionArgs.scroll_x || 0;
            scrollY = actionArgs.scrollY || actionArgs.scroll_y || 0;
          }

          if (this.provider === AIProvider.OpenAI) {
            // Invert scroll values for OpenAI
            scrollX = -scrollX;
            scrollY = -scrollY;
          }

          console.log(`[Agent] Calling: scroll(${x}, ${y}, ${scrollX}, ${scrollY})`);
          await this.computer.scroll(x, y, scrollX, scrollY, this.provider);
          break;
        }
        case "type": {
          const text = actionArgs.text || "";
          console.log(`[Agent] Calling: type(${JSON.stringify(text)})`);
          console.log(`[Agent] About to type: "${text}" (length: ${text.length})`);
          await this.computer.type(text);
          // Add a small delay to ensure the text is processed
          await this.computer.wait(100);
          console.log(`[Agent] Finished typing: "${text}"`);
          break;
        }
        case "keypress": {
          const keys = actionArgs.keys || [];
          console.log(`[Agent] Calling: keypress(${JSON.stringify(keys)})`);
          await this.computer.keypress(keys);
          break;
        }
        case "move": {
          const x = actionArgs.x || 0;
          const y = actionArgs.y || 0;
          console.log(`[Agent] Calling: move(${x}, ${y})`);
          await this.computer.move(x, y);
          break;
        }
        case "drag": {
          const path = actionArgs.path || [];
          console.log(`[Agent] Calling: drag(${JSON.stringify(path)})`);
          await this.computer.drag(path);
          break;
        }
        case "wait": {
          const ms = actionArgs.ms || 1000;
          console.log(`[Agent] Calling: wait(${ms})`);
          await this.computer.wait(ms);
          break;
        }
        case "screenshot": {
          console.log(`[Agent] Calling: screenshot()`);
          await this.computer.screenshot();
          break;
        }
        case "key": {
          // Convert Anthropic "key" action to keypress format
          const text = actionArgs.text || "";
          let keys: string[] = [];

          if (text.includes("+")) {
            // Split key combinations like "cmd+space" into ["cmd", "space"]
            keys = text.split("+").map((k: string) => k.trim());
          } else {
            // Single key
            keys = [text];
          }

          console.log(
            `[Agent] Calling: keypress(${JSON.stringify(
              keys
            )}) [converted from key action: ${text}]`
          );
          await this.computer.keypress(keys);

          // Add automatic wait for certain key combinations that need time to take effect
          if (
            text.toLowerCase().includes("cmd+space") ||
            text.toLowerCase().includes("command+space")
          ) {
            console.log(`[Agent] Auto-waiting 800ms after Spotlight shortcut`);
            await this.computer.wait(800);
          }
          console.log(`[Agent] Finished keypress: ${JSON.stringify(keys)}`);
          break;
        }
        case "left_click": {
          // Convert Anthropic "left_click" to "click"
          const coordinate = actionArgs.coordinate || [0, 0];
          const x = coordinate[0] || 0;
          const y = coordinate[1] || 0;
          console.log(`[Agent] Calling: click(${x}, ${y}, "left") [converted from left_click]`);
          await this.computer.click(x, y, "left");
          break;
        }
        case "right_click": {
          // Convert Anthropic "right_click" to "click"
          const coordinate = actionArgs.coordinate || [0, 0];
          const x = coordinate[0] || 0;
          const y = coordinate[1] || 0;
          console.log(`[Agent] Calling: click(${x}, ${y}, "right") [converted from right_click]`);
          await this.computer.click(x, y, "right");
          break;
        }
        case "middle_click": {
          // Convert Anthropic "middle_click" to "click"
          const coordinate = actionArgs.coordinate || [0, 0];
          const x = coordinate[0] || 0;
          const y = coordinate[1] || 0;
          console.log(`[Agent] Calling: click(${x}, ${y}, "middle") [converted from middle_click]`);
          await this.computer.click(x, y, "middle");
          break;
        }
        default: {
          // For other actions, check if they exist as methods on computer
          if (typeof (this.computer as any)[actionType] === "function") {
            if (Object.keys(actionArgs).length === 0) {
              console.log(`[Agent] Calling: ${actionType}()`);
              await (this.computer as any)[actionType]();
            } else {
              console.log(`[Agent] Calling: ${actionType}(${JSON.stringify(actionArgs)})`);
              await (this.computer as any)[actionType](actionArgs);
            }
          } else {
            console.warn(`[Agent] Action type ${actionType} not found on computer object`);
          }
          break;
        }
      }

      // Wait for action to complete before taking screenshot
      await this.computer.wait(200);

      // Screenshot after action
      const screenshotBase64 = await this.computer.screenshot();
      if (this.showImages) {
        // In Node, just log; in browser, could display
        console.log("[Agent] Screenshot taken (base64 length):", screenshotBase64.length);
      }

      // Safety checks
      for (const check of pendingChecks) {
        const message = check.message;
        if (!this.acknowledgeSafetyCheckCallback(message)) {
          console.error(
            `[Agent] Safety check failed: ${message}. Cannot continue with unacknowledged safety checks.`
          );
          throw new Error(
            `Safety check failed: ${message}. Cannot continue with unacknowledged safety checks.`
          );
        } else {
          console.log(`[Agent] Safety check acknowledged: ${message}`);
        }
      }

      const callOutput: ComputerCallResultMessage = {
        role: ConversationRole.User,
        response: {
          type: "computer_call_output",
          call_id: callId,
          acknowledged_safety_checks: pendingChecks,
          output: {
            type: "input_image",
            image_url: `data:image/png;base64,${screenshotBase64}`,
          },
        },
      };

      // Additional URL safety checks for browser environments
      // if (this.computer.getEnvironment() === "browser") {
      //   const currentUrl = this.computer.getCurrentUrl();
      //   console.log("[Agent] Current browser URL:", currentUrl);
      //   checkBlocklistedUrl(currentUrl);
      //   (callOutput.response.output as any).current_url = currentUrl;
      // }

      console.log("[Agent] Returning computer_call_output:", callOutput);
      return [callOutput];
    }

    console.log("[Agent] handleItem: No matching handler for item, returning empty array.");
    return [];
  }

  /**
   * Stop the agent by aborting ongoing operations
   */
  stop(): void {
    this.isRunning = false;
    if (this.abortController) {
      this.abortController.abort();
    }
  }

  /**
   * Run a full agent turn, looping until a final assistant message is produced.
   * Returns the full list of AgentMessages (including all intermediate steps).
   */
  async runFullTurn({
    inputItems,
    printSteps = true,
    debug = false,
    showImages = false,
    hasAttachedFiles = false,
  }: {
    inputItems: ApiMessage[];
    printSteps?: boolean;
    debug?: boolean;
    showImages?: boolean;
    hasAttachedFiles?: boolean;
  }): Promise<ApiMessage[]> {
    this.isRunning = true;
    this.abortController = new AbortController();
    this.printSteps = printSteps;
    this.debug = debug;
    this.showImages = showImages;
    this.hasAttachedFiles = hasAttachedFiles;

    let newItems: ApiMessage[] = [];

    // Helper function to stream messages
    const streamMessage = (message: ApiMessage) => {
      newItems.push(message);
      if (this.messageStreamCallback) this.messageStreamCallback(message);
    };

    try {
      let continueLoop = true;
      while (continueLoop && this.isRunning) {
        if (this.abortController?.signal.aborted) {
          console.log("[Agent] Operation aborted by user");
          break;
        }

        const messagesWithSystem = [...inputItems, ...newItems];

        const userMessages: APIUserMessage[] = await this.prepareUserMessages(messagesWithSystem);

        const streaming = this.createStreamingSession(streamMessage);

        const additionalAppContext = await this.buildAdditionalAppContext();

        Logger.info("Additional app context:", additionalAppContext);
        Logger.info("Sending User messages:", userMessages);
        Logger.info("Sending Tools:", this.tools);

        const response = await createResponse({
          model: this.model,
          tools: this.tools,
          truncation: "auto",
          provider: this.provider,
          abortSignal: this.abortController?.signal,
          userMessages: userMessages,
          allMessages: messagesWithSystem,
          conversationId: this.conversationId,
          agentId: this.selectedAgentId,
          os: this.computer?.getEnvironment() as OS,
          stream: this.streamingEnabled,
          additionalAppContext,
          computerUseEnabled: this.computerUseEnabled,
          onStream: this.streamingEnabled
            ? (event) => {
                switch (event.type) {
                  case "content_chunk":
                    streaming.onContentChunk(event.content);
                    break;
                  case "function_call":
                    streaming.onFunctionCall(event.data);
                    break;
                  case "computer_call":
                    streaming.onComputerCall(event.data);
                    break;
                  case "done":
                    streaming.onDone();
                    break;
                  case "error":
                    console.error("Streaming error:", event.error);
                    break;
                }
              }
            : undefined,
        });
        this.debugPrint(response);

        // Only process messages if not streaming (streaming already handled them)
        if (!this.streamingEnabled) {
          if (!response.messages || response.messages.length === 0) {
            if (this.debug) {
              console.log(response);
            }
            throw new Error("No output from model");
          }

          // Stream each model output message immediately
          for (const message of response.messages) {
            streamMessage(message);
          }

          // Handle each message and stream the results
          for (const item of response.messages) {
            const handled = await this.handleItem(item);
            for (const handledMessage of handled) {
              streamMessage(handledMessage);
            }
          }
        } else {
          console.log("[Agent] Processing streamed messages");
          await this.handleToolMessages(response.messages, streamMessage);
        }

        continueLoop = this.shouldContinueLoop(response);
      }
    } catch (error) {
      // Handle abort errors gracefully
      if (
        error instanceof Error &&
        (error.message === "Request aborted" ||
          error.name === "AbortError" ||
          error.message === "canceled" ||
          error.name === "CanceledError" ||
          error.name === "CancelledError" ||
          (error as any).code === "ERR_CANCELED")
      ) {
        console.log("[Agent] Agent execution was stopped by user");
        // Single, consistent stop message
        // streamMessage({
        //   role: ConversationRole.Agent,
        //   response: {
        //     type: "content",
        //     content: "Agent stopped.",
        //   },
        // });
      } else {
        // Re-throw other errors
        console.error("[Agent] Error during agent execution:", error);
        throw error;
      }
    } finally {
      this.isRunning = false;
    }

    return newItems;
  }
}
