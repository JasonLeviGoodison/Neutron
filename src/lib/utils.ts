import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { PreemptiveHelpCategory } from "./types";
import { AIProvider } from "../requests/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const classifyActivity = (appName: string, windowTitle: string): PreemptiveHelpCategory => {
  const title = windowTitle.toLowerCase();
  const app = appName.toLowerCase();

  if (title.includes(" - google docs")) {
    return PreemptiveHelpCategory.DOCUMENT_WRITING;
  }

  if (!title.includes("inbox")) {
    if ((title.includes(" mail") && title.split(" - ").length >= 3) || title.includes(" gmail")) {
      return PreemptiveHelpCategory.REPLYING_TO_EMAIL;
    }
  }

  // if (title.includes("flights to") || title.includes("flights from")) {
  //   return PreemptiveHelpCategory.BOOKING_A_FLIGHT;
  // }

  if (app === "preview" || app === "photos" || app === "microsoft photos") {
    return PreemptiveHelpCategory.READING_PDF_OR_IMAGE;
  }

  return PreemptiveHelpCategory.OTHER;
};

export function safeLocalStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeLocalStorageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // intentionally ignored
  }
}

export function getInitialProvider(): AIProvider {
  const saved = safeLocalStorageGet("neutron:lastProvider");
  if (
    saved === AIProvider.OpenAI ||
    saved === AIProvider.Anthropic ||
    saved === AIProvider.Gemini
  ) {
    return saved as AIProvider;
  }
  return AIProvider.Anthropic;
}

export function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}

export function fileIdFromPath(path: string): string {
  return `f_${hashString(path.toLowerCase())}`;
}
