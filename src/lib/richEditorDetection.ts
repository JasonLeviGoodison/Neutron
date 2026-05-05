import { RunningWindow } from "../contexts/RunningAppContext";

export function isRichTextEditorTarget(info?: RunningWindow | null): boolean {
  const a = info?.appName?.toLowerCase?.() || "";
  const w = info?.windowTitle?.toLowerCase?.() || "";
  const t = info?.textContent?.toLowerCase?.() || "";
  if (a.includes("notion") || w.includes("notion") || t.includes("notion")) return true;
  if (a.includes("google docs") || w.includes("google docs") || t.includes("google docs"))
    return true;
  return false;
}
