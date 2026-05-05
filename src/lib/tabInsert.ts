export async function insertIntoFrontmost(text: string): Promise<void> {
  try {
    await window.electronAPI.focusFrontmostApp?.();
    await window.electronAPI.insertText(text);
  } catch {
    try {
      await window.electronAPI.typeText(text);
    } catch {}
  }
}

export async function insertIntoFocused(text: string, retries = 3): Promise<void> {
  // Primary path: clipboard paste via main process
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await window.electronAPI.insertText(text);
      if (!res || (res as any).success !== true) {
        throw new Error((res as any)?.error || "Insert returned unsuccessful result");
      }
      // Small pacing yield helps downstream apps settle between back-to-back pastes
      await new Promise((resolve) => setTimeout(resolve, Math.min(40 * attempt, 120)));
      return;
    } catch (err) {
      if (attempt === retries) break;
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await window.electronAPI.typeText(text);
      if (!res || (res as any).success !== true) {
        throw new Error((res as any)?.error || "Type returned unsuccessful result");
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(30 * attempt, 90)));
      return;
    } catch (err) {
      if (attempt === retries) throw err as Error;
      await new Promise((resolve) => setTimeout(resolve, 120 * attempt));
    }
  }
}

export { insertRichTextEditor } from "./richTextInsert";

export function extractLatestFencedBlock(markdown: string): {
  text: string | null;
  isComplete: boolean;
} {
  if (!markdown) return { text: null, isComplete: false };

  const fullRegex = /```[a-zA-Z0-9_\-]*\n([\s\S]*?)```/g;
  let last: RegExpExecArray | null = null;
  let match: RegExpExecArray | null;
  while ((match = fullRegex.exec(markdown)) !== null) {
    last = match;
  }

  if (last && last[1]) {
    return { text: last[1], isComplete: true };
  }

  const partial = markdown.match(/```[a-zA-Z0-9_\-]*\n([\s\S]*$)/);
  if (partial && partial[1]) {
    return { text: partial[1], isComplete: false };
  }

  return { text: null, isComplete: false };
}
