export function normalizeBullets(input: string): string {
  const hasBullet = input.includes("•");
  if (!hasBullet) return input;
  const parts = input
    .split("•")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (parts.length <= 1) return input;
  return parts.map((p) => `- ${p}`).join("\n");
}
