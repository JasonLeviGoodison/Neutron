export function splitNotificationText(text: string): string[] {
  const t = text.trim();
  const words = t.split(/\s+/);
  if (words.length <= 5) return [t];
  const punctIdx = t.search(/[.!?](\s|$)/);
  if (punctIdx !== -1 && punctIdx < t.length - 1) {
    const first = t.slice(0, punctIdx + 1).trim();
    const second = t.slice(punctIdx + 1).trim();
    return [first, second];
  }
  const mid = Math.ceil(words.length / 2);
  const first = words.slice(0, mid).join(" ") + ".";
  const second = words.slice(mid).join(" ");
  return [first.trim(), second.trim()].filter(Boolean);
}
