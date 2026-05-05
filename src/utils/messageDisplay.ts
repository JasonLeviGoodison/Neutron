import { ApiMessage, ConversationRole, ImageResponse, InputFileResponse } from "../types";

export type DisplayImageAttachment = { kind: "image"; url: string; label?: string };
export type DisplayFileAttachment = { kind: "file"; filename: string };
export type DisplayAttachment = DisplayImageAttachment | DisplayFileAttachment;

export type DisplayItem = {
  base: ApiMessage;
  attachments: DisplayAttachment[];
};

function isUserContent(msg: ApiMessage): boolean {
  return msg.role === ConversationRole.User && msg?.response?.type === "content";
}

function toAttachment(msg: ApiMessage): DisplayAttachment | null {
  const t = msg?.response?.type;
  if (msg.role !== ConversationRole.User) return null;
  if (t === "image") {
    const r = msg.response as ImageResponse;
    return { kind: "image", url: r.imageUrl, label: r.content };
  }
  if (t === "input_file") {
    const r = msg.response as InputFileResponse;
    return { kind: "file", filename: r.filename };
  }
  return null;
}

export function buildDisplayItems(messages: ApiMessage[]): DisplayItem[] {
  const result: DisplayItem[] = [];
  let index = 0;
  while (index < messages.length) {
    const current = messages[index];
    if (!isUserContent(current)) {
      result.push({ base: current, attachments: [] });
      index += 1;
      continue;
    }

    const attachments: DisplayAttachment[] = [];
    let lookahead = index + 1;
    for (; lookahead < messages.length; lookahead += 1) {
      const attachment = toAttachment(messages[lookahead]);
      if (!attachment) break;
      attachments.push(attachment);
    }
    result.push({ base: current, attachments });
    index = lookahead;
  }
  return result;
}
