import React from "react";
import { ApiMessage } from "../../types";
import { DisplayAttachment } from "../../utils/messageDisplay";

type UserMessageProps = {
  message: ApiMessage;
  attachments?: DisplayAttachment[];
};

const UserMessage: React.FC<UserMessageProps> = ({ message, attachments = [] }) => {
  if (message.response.type !== "content") return null;
  return (
    <div className="px-3 py-2 flex justify-end" data-overlay-interactive>
      <div
        className={[
          "relative w-fit max-w-[450px]",
          "rounded-2xl border border-indigo-200/80",
          "bg-indigo-50",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),_0_12px_28px_rgba(0,0,0,0.18)]",
          "px-4 py-3",
          "text-[#212121]",
        ].join(" ")}
      >
        <div className="text-[15px] leading-[1.55]">{message.response.content}</div>
        {attachments.length > 0 && (
          <div className="mt-2 space-y-1">
            {attachments.map((att, idx) => {
              if (att.kind === "image") {
                return (
                  <div key={idx} className="rounded border border-indigo-200/60 bg-white/70 p-1">
                    <img
                      src={att.url}
                      alt={att.label || "attachment"}
                      className="max-w-full h-auto"
                    />
                    {att.label && (
                      <div className="text-[12px] text-slate-600 mt-1">{att.label}</div>
                    )}
                  </div>
                );
              }
              return (
                <div
                  key={idx}
                  className="rounded border border-indigo-200/60 bg-white/70 px-2 py-1 text-[13px] text-slate-800"
                >
                  {att.filename}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserMessage;
