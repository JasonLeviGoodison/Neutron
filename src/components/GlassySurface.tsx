import React from "react";

type GlassySurfaceProps = {
  className?: string;
  children?: React.ReactNode;
  variant?: "dark" | "light";
};

const GlassySurface: React.FC<GlassySurfaceProps> = ({ className, children, variant = "dark" }) => {
  return (
    <div className={`relative overflow-hidden ${className || ""}`}>
      <div
        className={
          variant === "light"
            ? "absolute inset-0 pointer-events-none bg-gradient-to-b from-[rgba(245,245,245,0.95)] via-[rgba(245,245,245,0.92)] to-[rgba(245,245,245,0.95)] ring-1 ring-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),_0_20px_40px_rgba(0,0,0,0.2)]"
            : "absolute inset-0 pointer-events-none bg-gradient-to-b from-[rgba(24,24,27,0.92)] via-[rgba(24,24,27,0.9)] to-[rgba(24,24,27,0.92)] ring-1 ring-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),_0_4px_24px_rgba(0,0,0,0.4)]"
        }
        aria-hidden
      />
      <div className="relative">{children}</div>
    </div>
  );
};

export default GlassySurface;
