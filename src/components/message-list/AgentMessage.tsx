import React from "react";
import ReactMarkdown from "react-markdown";
import { ApiMessage } from "../../types";
import { buildMarkdownComponents, normalizeMarkdown } from "./MarkdownComponents";
import { cn } from "../../lib/utils";

const markdownComponents = buildMarkdownComponents();

type AgentMessageProps = {
  message: ApiMessage;
};

const AgentMessage: React.FC<AgentMessageProps> = ({ message }) => {
  if (message.response.type !== "content") return null;

  return (
    <div className="px-3 py-2 flex" data-overlay-interactive>
      <div
        className={cn(
          "relative w-fit max-w-[600px] overflow-hidden",
          "rounded-2xl border border-slate-200/80",
          "bg-gradient-to-b from-white/95 to-slate-50/95",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),_0_12px_28px_rgba(0,0,0,0.18)]",
          "backdrop-blur-xl",
          "px-4 py-3",
          "text-[#212121]"
        )}
      >
        <div className="min-w-0">
          <div className="text-[15px] leading-[1.55] break-words [word-break:break-word] [overflow-wrap:anywhere] [&_*]:max-w-full [&_*]:text-[#212121] [&_img]:h-auto [&_pre]:overflow-x-auto [&_pre]:whitespace-pre-wrap [&_code]:break-words [&_.paragraph]:text-[#212121] [&_.heading-1]:text-[#111827] [&_.heading-2]:text-[#111827] [&_.heading-3]:text-[#1f2937] [&_.strong]:text-[#111827] [&_.emphasis]:text-[#111827] [&_.blockquote]:text-[#374151] [&_.link]:text-[#2563eb] [&_a]:text-[#2563eb] [&_b]:text-[#111827] [&_strong]:text-[#111827] [&_em]:text-[#111827] [&_i]:text-[#111827]">
            <ReactMarkdown components={markdownComponents}>
              {normalizeMarkdown(message.response.content)}
            </ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgentMessage;
