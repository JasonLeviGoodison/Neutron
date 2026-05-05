function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitLines(text: string): string[] {
  return (text ?? "").split(/\r?\n/);
}

function parseHeading(line: string): { hashes: string | null; rest: string } {
  const m = line.match(/^(#{1,3})(.*)$/);
  if (!m) return { hashes: null, rest: line };
  const hashes = m[1];
  const restRaw = m[2] || "";
  const rest = restRaw.startsWith(" ") ? restRaw.slice(1) : restRaw;
  return { hashes, rest };
}

export async function insertRichTextEditor(text: string): Promise<void> {
  const parts = splitLines(text ?? "");
  for (let i = 0; i < parts.length; i++) {
    const line = parts[i];
    if (line.length > 0) {
      const { hashes, rest } = parseHeading(line);
      if (hashes) {
        const res1 = await window.electronAPI.insertText(hashes);
        if (!res1 || (res1 as any).success !== true) {
          throw new Error((res1 as any)?.error || "Insert returned unsuccessful result");
        }
        await delay(10);
        const ks = await window.electronAPI.keypress(["space"]);
        if (!ks || (ks as any).success !== true) {
          throw new Error((ks as any)?.error || "Keypress returned unsuccessful result");
        }
        await delay(10);
        if (rest.length > 0) {
          const res2 = await window.electronAPI.insertText(rest);
          if (!res2 || (res2 as any).success !== true) {
            throw new Error((res2 as any)?.error || "Insert returned unsuccessful result");
          }
        }
        await delay(20);
      } else {
        const res = await window.electronAPI.insertText(line);
        if (!res || (res as any).success !== true) {
          throw new Error((res as any)?.error || "Insert returned unsuccessful result");
        }
        await delay(20);
      }
    }
    if (i < parts.length - 1) {
      const r = await window.electronAPI.keypress(["enter"]);
      if (!r || (r as any).success !== true) {
        throw new Error((r as any)?.error || "Keypress returned unsuccessful result");
      }
      await delay(20);
    }
  }
}
