import React from "react";
import { cn } from "../../lib/utils";

type KeyCapProps = {
  children: React.ReactNode;
  className?: string;
};

const KeyCap: React.FC<KeyCapProps> = ({ children, className }) => {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-[6px] w-5 h-5",
        "bg-gradient-to-b from-[rgba(255,255,255,0.56)] to-[rgba(255,255,255,0.28)]",
        "shadow-[inset_0_1px_2px_rgba(255,255,255,0.25)] border border-white/0",
        "text-[#212121] text-[15px] leading-[14px]",
        className
      )}
    >
      {children}
    </span>
  );
};

export default KeyCap;
