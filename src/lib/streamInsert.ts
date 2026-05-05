import { extractLatestFencedBlock } from "./tabInsert";

export interface DeltaResult {
  delta: string;
  hasBlock: boolean;
  isComplete: boolean;
}

export function computeDeltaFromMarkdown(state: string, markdown: string): DeltaResult {
  const { text, isComplete } = extractLatestFencedBlock(markdown);
  if (!text) {
    return { delta: "", hasBlock: false, isComplete: false };
  }

  const prev = state || "";
  if (text === prev) {
    return { delta: "", hasBlock: true, isComplete };
  }

  if (text.startsWith(prev)) {
    const delta = text.slice(prev.length);
    return { delta, hasBlock: true, isComplete };
  }

  return { delta: "", hasBlock: true, isComplete };
}
