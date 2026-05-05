export const SIDEBAR_X_STORAGE_KEY = "sidebarX";

export function readSidebarX(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(SIDEBAR_X_STORAGE_KEY);
  const parsed = raw ? parseFloat(raw) : 0;
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function writeSidebarX(x: number): void {
  if (typeof window === "undefined") return;
  const clamped = Math.min(0, x);
  window.localStorage.setItem(SIDEBAR_X_STORAGE_KEY, String(clamped));
}
