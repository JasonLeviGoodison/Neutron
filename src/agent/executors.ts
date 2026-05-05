import { Computer } from "../computer";
import {
  FunctionCallName,
  OSCalendarAddEventArgs,
  OSCalendarListEventsArgs,
  OSRemindersAddArgs,
} from "../types/toolCalls";
import {
  OSCalendarAddEventResult,
  OSCalendarListEventsResult,
  OSRemindersAddResult,
  OSRemindersListResult,
} from "../types/integrations";

export async function executeIntegrationTool(
  name: FunctionCallName,
  rawArgs: unknown,
  computer: Computer
): Promise<
  | OSCalendarAddEventResult
  | OSCalendarListEventsResult
  | OSRemindersAddResult
  | OSRemindersListResult
> {
  const args = (rawArgs || {}) as Record<string, unknown>;

  switch (name) {
    case "os_calendar_add_event": {
      const {
        title = "",
        date = "",
        time = "",
        durationMinutes,
      } = args as OSCalendarAddEventArgs & Record<string, unknown>;
      return computer.osCalendarAddEvent(
        String(title),
        String(date),
        String(time),
        typeof durationMinutes === "number" ? durationMinutes : undefined
      );
    }
    case "os_calendar_list_events": {
      const { date = "" } = args as OSCalendarListEventsArgs & Record<string, unknown>;
      return computer.osCalendarListEvents(String(date));
    }
    case "os_reminders_add": {
      const { title = "", dueDate } = args as OSRemindersAddArgs;
      return computer.osRemindersAdd(String(title), dueDate ? String(dueDate) : undefined);
    }
    case "os_reminders_list": {
      return computer.osRemindersList();
    }
    default:
      throw new Error(`Unknown integration tool: ${name}`);
  }
}
