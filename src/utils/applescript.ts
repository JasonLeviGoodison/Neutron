export const escapeAppleScriptString = (s: string) => (s || "").replace(/"/g, '\\"');

export const shellSingleQuote = (s: string) => `'` + s.replace(/'/g, `"'"'`) + `'`;

export const formatAppleScriptLongDate = (dateStr: string, time?: string) => {
  if (time) {
    const d = new Date(`${dateStr}T${time.length === 5 ? time + ":00" : time}`);
    if (!isNaN(d.getTime())) {
      const longDate = d.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      return `${longDate} ${hh}:${mm}`;
    }
    return `${dateStr} ${time}`;
  }

  const d = new Date(`${dateStr}T00:00:00`);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }
  return dateStr;
};

export const buildCalendarAddEventScript = (
  title: string,
  date: string,
  time: string,
  durationMinutes: number
) => {
  const when = formatAppleScriptLongDate(date, time);
  return `tell application "Calendar" to tell calendar 1 to make new event with properties {summary:"${escapeAppleScriptString(
    title
  )}", start date:date "${escapeAppleScriptString(
    when
  )}", end date:(date "${escapeAppleScriptString(when)}") + ${durationMinutes} * minutes}`;
};

export const buildCalendarListEventsScript = (date: string) => {
  const day = formatAppleScriptLongDate(date);
  const startStr = `${day} 00:00`;
  const endStr = `${day} 23:59`;
  return `set startOfDay to date "${escapeAppleScriptString(startStr)}"
set endOfDay to date "${escapeAppleScriptString(endStr)}"
tell application "Calendar"
  tell calendar 1
    set theEvents to every event whose start date ≥ startOfDay and start date ≤ endOfDay
    set out to {}
    repeat with e in theEvents
      copy {summary of e as string, start date of e as string, end date of e as string} to end of out
    end repeat
  end tell
end tell
return out`;
};

export const buildRemindersAddScript = (title: string, dueDate?: string) => {
  if (dueDate) {
    const when = formatAppleScriptLongDate(dueDate, "09:00");
    return `tell application "Reminders" to make new reminder with properties {name:"${escapeAppleScriptString(
      title
    )}", due date:date "${escapeAppleScriptString(when)}"}`;
  }
  return `tell application "Reminders" to make new reminder with properties {name:"${escapeAppleScriptString(
    title
  )}"}`;
};

export const buildRemindersListScript = () => `tell application "Reminders"
  set theRems to reminders of list 1 whose completed is false
  set out to {}
  repeat with r in theRems
    set dueStr to ""
    try
      set dueStr to (due date of r) as string
    end try
    copy {name of r as string, dueStr} to end of out
  end repeat
end tell
return out`;
