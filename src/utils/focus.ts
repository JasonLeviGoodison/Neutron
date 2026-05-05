export function focusTextareaToEnd(textareaRef: React.RefObject<HTMLTextAreaElement | null>): void {
  const el = textareaRef.current;
  if (!el) return;
  el.focus({ preventScroll: true });
  try {
    const len = (el.value || "").length;
    el.setSelectionRange(len, len);
  } catch {}
}
