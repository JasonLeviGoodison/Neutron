import React from "react";
import { Check } from "lucide-react";

export interface ProfileForm {
  firstName: string;
  lastName: string;
  work: string;
}

export const StepHeader: React.FC<{
  step: number;
  total: number;
  title: string;
  subtitle?: string;
}> = ({ step, total, title, subtitle }) => {
  const pct = Math.round(((step + 1) / total) * 100);
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-5">
        <span className="text-xs text-zinc-400">
          {step + 1} / {total}
        </span>
      </div>
      <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>}
      <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full bg-gradient-to-r from-sky-500 to-indigo-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <div
    className={`rounded-xl border border-white/10 bg-zinc-900/60 p-4 shadow-[0_8px_24px_rgba(0,0,0,0.35)] ${
      className || ""
    }`}
  >
    {children}
  </div>
);

export const Tag: React.FC<{ ok?: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
      ok ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"
    }`}
  >
    {ok ? <Check className="h-3.5 w-3.5" /> : null}
    {children}
  </span>
);
