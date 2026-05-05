export const buildFullName = (firstName: string, lastName: string): string => {
  const parts = [firstName?.trim() || "", lastName?.trim() || ""].filter(Boolean);
  return parts.join(" ").trim();
};

export const parseFullName = (
  fullName: string | undefined | null
): { firstName: string; lastName: string } => {
  const safe = (fullName || "").trim();
  if (!safe) return { firstName: "", lastName: "" };
  const parts = safe.split(" ");
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ") || "";
  return { firstName, lastName };
};
