import { SuggestionRule, SuggestionType } from "./suggestion-rules";
import { PreemptiveHelpCategory } from "./types";

export const defaultSuggestionRules: SuggestionRule[] = [
  {
    id: "gmail-walkthrough",
    name: "Gmail Walkthrough",
    condition: (_classification, _appName, windowTitle) => {
      const title = (windowTitle || "").toLowerCase();
      // Heuristic: when Gmail is open
      return (
        (title.includes("gmail") || title.includes("inbox") || title.includes("mail.google.com")) &&
        !title.includes("chats")
      );
    },
    suggestions: [
      {
        id: "gmail-3x-faster",
        label: "Idea: Clear email 3x faster",
        icon: "TrendingUp",
        action: "gmail-walkthrough",
        tooltip: "Enable gmail shortcuts to get pretty much same experience as SuperHuman for free",
        instruction:
          "I want to learn how to clear my email 3x faster. First, make sure to take me directly to where I can turn on keyboard shortcuts so I can go through my email faster. Please bring me to https://mail.google.com/mail/u/1/#settings/general:~:text=Keyboard%20shortcuts",
        type: SuggestionType.autoSend,
        priority: 110,
        onceKey: "gmailWalkthroughCompleted",
      },
    ],
    maxSuggestions: 1,
  },
  {
    id: "pdf-image-reading",
    name: "PDF/Image Reading",
    condition: (classification) => classification === PreemptiveHelpCategory.READING_PDF_OR_IMAGE,
    suggestions: [
      {
        id: "summarize-document",
        label: "Summarize",
        icon: "BookOpen",
        action: "summarize-document-request",
        tooltip: "Get a summary of this document",
        instruction: "Summarize the open document concisely.",
        type: SuggestionType.autoSend,
        priority: 90,
      },
      {
        id: "extract-data",
        label: "Extract Data",
        icon: "Database",
        action: "extract-data-request",
        tooltip: "Extract structured data from this document",
        instruction: "Extract key entities and present as structured JSON.",
        type: SuggestionType.insertOnly,
        priority: 80,
      },
    ],
  },
  {
    id: "apple-mail",
    name: "Apple Mail",
    condition: (_classification, appName) => (appName || "").toLowerCase() === "mail",
    suggestions: [
      {
        id: "reply-apple-mail",
        label: "Draft Reply",
        icon: "Reply",
        action: "draft-reply-request",
        tooltip: "Draft a concise and professional reply email.",
        instruction:
          "Draft a concise, professional reply addressing key points in their email, don't include any other text before or after the reply.",
        type: SuggestionType.tabToGenerate,
        priority: 100,
      },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    condition: (_classification, appName, windowTitle) => {
      const app = (appName || "").toLowerCase();
      const title = (windowTitle || "").toLowerCase();
      return app.includes("slack") || title.includes("slack");
    },
    suggestions: [
      {
        id: "reply-slack",
        label: "Draft Reply",
        icon: "Reply",
        action: "draft-reply-request",
        tooltip: "Draft a reply message",
        instruction:
          "Draft a concise, professional reply, don't include any other text before or after the reply.",
        type: SuggestionType.tabToGenerate,
        priority: 100,
      },
    ],
  },
  {
    id: "spreadsheet-analysis",
    name: "Spreadsheet Analysis",
    condition: (_classification, appName, windowTitle) => {
      const app = (appName || "").toLowerCase();
      const title = (windowTitle || "").toLowerCase();
      // Match Google Sheets, Excel, Airtable
      return (
        app.includes("excel") ||
        app.includes("airtable") ||
        title.includes("google sheets") ||
        title.includes("sheet -") || // common Sheets window titles
        title.includes("airtable")
      );
    },
    suggestions: [
      {
        id: "summarize-data",
        label: "Summarize",
        icon: "FileText",
        action: "summarize-spreadsheet-request",
        tooltip: "Summarize the key trends and insights in this data",
        instruction:
          "Analyze the visible spreadsheet and summarize the most important insights and trends. Be concise but highlight actionable takeaways.",
        type: SuggestionType.autoSend,
        priority: 100,
      },
      {
        id: "interpret-data",
        label: "Interpret",
        icon: "BarChart2",
        action: "interpret-spreadsheet-request",
        tooltip: "Interpret data and explain what it means",
        instruction:
          "Interpret the spreadsheet data in plain language, explaining what the numbers mean and what decisions or actions they suggest.",
        type: SuggestionType.insertOnly,
        priority: 95,
      },
    ],
  },
  {
    id: "document-writing",
    name: "Document Writing",
    condition: (classification) => classification === PreemptiveHelpCategory.DOCUMENT_WRITING,
    suggestions: [
      {
        id: "summarize-document",
        label: "Summarize",
        icon: "ArrowRight",
        action: "summarize-document-request",
        tooltip: "Get a summary of this document",
        instruction: "Summarize the current draft in 5 bullet points.",
        type: SuggestionType.insertOnly,
        priority: 90,
      },
    ],
  },
  {
    id: "email-reply",
    name: "Email Reply",
    condition: (classification) => classification === PreemptiveHelpCategory.REPLYING_TO_EMAIL,
    suggestions: [
      {
        id: "draft-reply",
        label: "Draft Reply",
        icon: "Reply",
        action: "draft-reply-request",
        tooltip: "Draft a concise and informal reply email.",
        instruction:
          "Draft a concise, informal reply addressing key points in their email, don't include any other text before or after the reply.",
        // TODO REMOVE THIS
        type: SuggestionType.tabToGenerate,
        priority: 100,
      },
      {
        id: "gmail-tip-j-next",
        label: "Next Email",
        icon: "Hash",
        action: "gmail-tip-j",
        tooltip: "Press j to move to a newer conversation",
        instruction: "Press 'j' to move to a newer conversation",
        type: SuggestionType.notActionable,
        priority: 70,
        requiresSettingKey: "gmailWalkthroughCompleted",
        shortcut: "j",
      },
      {
        id: "gmail-tip-e-archive",
        label: "Archive Email",
        icon: "Hash",
        action: "gmail-tip-e",
        tooltip: "Press e to archive the current email",
        instruction: "Tip: In Gmail, press 'e' to archive the current email.",
        type: SuggestionType.insertOnly,
        priority: 65,
        requiresSettingKey: "gmailWalkthroughCompleted",
        shortcut: "e",
      },
      {
        id: "summarize-email",
        label: "Summarize",
        icon: "FileText",
        action: "summarize-email-request",
        tooltip: "Summarize this email thread",
        instruction: "Summarize the email thread focusing on decisions and action items.",
        type: SuggestionType.autoSend,
        priority: 60,
      },
    ],
  },
  // {
  //   id: "flight-booking",
  //   name: "Flight Booking",
  //   condition: (classification) => classification === PreemptiveHelpCategory.BOOKING_A_FLIGHT,
  //   suggestions: [
  //     {
  //       id: "compare-prices",
  //       label: "Research Flights",
  //       icon: "TrendingUp",
  //       action: "compare-flight-prices-request",
  //       tooltip: "Research flight prices across sites",
  //       instruction: "Research the cheapest round-trip flights for my route and dates.",
  //       type: "auto-send",
  //       priority: 100,
  //     },
  //   ],
  // },
  // {
  //   id: "file-searching",
  //   name: "File Searching",
  //   condition: (classification) => classification === PreemptiveHelpCategory.LOOKING_FOR_FILES,
  //   suggestions: [
  //     {
  //       id: "smart-search",
  //       label: "Smart Search",
  //       icon: "Search",
  //       action: "smart-file-search-request",
  //       tooltip: "Search files intelligently by content",
  //       instruction: "Search for files related to the current topic by content.",
  //       type: "insert-only",
  //       priority: 100,
  //     },
  //   ],
  // },
  // {
  //   id: "social-media",
  //   name: "Social Media",
  //   condition: (classification) =>
  //     classification === PreemptiveHelpCategory.WRITING_SOCIAL_MEDIA_POST,
  //   suggestions: [
  //     {
  //       id: "improve-post",
  //       label: "Improve",
  //       icon: "Sparkles",
  //       action: "improve-social-post-request",
  //       tooltip: "Improve engagement and tone",
  //       instruction: "Improve the post for engagement while keeping the original voice.",
  //       type: "insert-only",
  //       priority: 100,
  //     },
  //   ],
  // },
];
