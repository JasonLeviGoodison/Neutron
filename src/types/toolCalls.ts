export type FunctionCallName =
  | "run_terminal_command"
  | "open_application"
  | "os_calendar_add_event"
  | "os_calendar_list_events"
  | "os_reminders_add"
  | "os_reminders_list";

export type OSCalendarAddEventArgs = {
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  durationMinutes?: number;
};

export type OSCalendarListEventsArgs = {
  date: string; // YYYY-MM-DD
};

export type OSRemindersAddArgs = {
  title: string;
  dueDate?: string; // YYYY-MM-DD
};

export type ToolCall =
  | { name: "os_calendar_add_event"; args: OSCalendarAddEventArgs }
  | { name: "os_calendar_list_events"; args: OSCalendarListEventsArgs }
  | { name: "os_reminders_add"; args: OSRemindersAddArgs }
  | { name: "os_reminders_list"; args: Record<string, never> }
  | { name: "run_terminal_command"; args: { command: string; undoCommand?: string } }
  | { name: "open_application"; args: { app_name: string } }
  | { name: string; args: Record<string, unknown> };
