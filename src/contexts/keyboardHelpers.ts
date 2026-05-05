export type VoiceMode = "normal" | "autoInsert";

export async function resolveVoiceMode(
  action: string,
  isSidebarVisible: boolean
): Promise<VoiceMode> {
  if (action === "voice-autoinsert-hold") return "autoInsert";
  if (action === "voice-normal-hold") return "normal";

  return !isSidebarVisible ? "autoInsert" : "normal";
}
