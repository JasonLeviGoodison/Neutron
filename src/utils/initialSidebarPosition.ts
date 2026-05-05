export function getInitialSidebarX(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem("sidebarX");
  if (raw === null) return -8;
  const parsed = parseFloat(raw);
  if (Number.isNaN(parsed)) return 0;
  return Math.min(0, parsed);
}
