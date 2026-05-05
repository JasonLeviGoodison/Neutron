import { SETTINGS_KEYS } from "../shared/types/settings";
import { ComputerTool } from "../src/types";
import { getInternalSetting } from "./InternalSettings";

export class ToolRegistry {
  constructor() {}

  async getBaseTools(): Promise<ComputerTool[]> {
    return [
      {
        type: "function",
        function: {
          name: "run_terminal_command",
          description:
            "Execute a terminal command and return the output. Use this for shell commands, file operations, system tasks, etc.",
          parameters: {
            type: "object",
            properties: {
              command: {
                type: "string",
                description:
                  "The terminal command to execute (e.g., 'ls -la', 'pwd', 'mkdir test')",
              },
              undoCommand: {
                type: "string",
                description:
                  "If modifying anything (settings, files, ...) this is the command to undo it",
              },
            },
            additionalProperties: false,
            required: ["command"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "open_application",
          description: "Open/launch an application by name. Use instead of spotlight search.",
          parameters: {
            type: "object",
            properties: {
              app_name: { type: "string", description: "Name of the application to open" },
            },
            additionalProperties: false,
            required: ["app_name"],
          },
        },
      },
    ];
  }

  async getCalendarTools(): Promise<ComputerTool[]> {
    const enabled = !!(await getInternalSetting(SETTINGS_KEYS.integrationsOSCalendarEnabled));
    if (!enabled) return [];
    return [
      {
        type: "function",
        function: {
          name: "os_calendar_add_event",
          description:
            "Add an event to Apple Calendar. Provide title, date (YYYY-MM-DD), time (HH:MM), and optional durationMinutes.",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string" },
              date: { type: "string" },
              time: { type: "string" },
              durationMinutes: { type: "number" },
            },
            required: ["title", "date", "time"],
            additionalProperties: false,
          },
        },
      },
      {
        type: "function",
        function: {
          name: "os_calendar_list_events",
          description:
            "List events on a specific date from Apple Calendar. Provide date (YYYY-MM-DD).",
          parameters: {
            type: "object",
            properties: { date: { type: "string" } },
            required: ["date"],
            additionalProperties: false,
          },
        },
      },
    ];
  }

  async getRemindersTools(): Promise<ComputerTool[]> {
    const enabled = !!(await getInternalSetting(SETTINGS_KEYS.integrationsOSRemindersEnabled));
    if (!enabled) return [];
    return [
      {
        type: "function",
        function: {
          name: "os_reminders_add",
          description: "Add a reminder with title and optional dueDate (YYYY-MM-DD).",
          parameters: {
            type: "object",
            properties: { title: { type: "string" }, dueDate: { type: "string" } },
            required: ["title"],
            additionalProperties: false,
          },
        },
      },
      {
        type: "function",
        function: {
          name: "os_reminders_list",
          description: "List pending reminders.",
          parameters: { type: "object", properties: {}, additionalProperties: false },
        },
      },
    ];
  }

  async getAllTools(): Promise<ComputerTool[]> {
    const [base, cal, rem] = await Promise.all([
      this.getBaseTools(),
      this.getCalendarTools(),
      this.getRemindersTools(),
    ]);
    return [...base, ...cal, ...rem];
  }
}
