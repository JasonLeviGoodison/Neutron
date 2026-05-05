import React from "react";

interface IntegrationCardProps {
  icon: React.ReactNode;
  name: string;
  description: string;
  enabled: boolean;
  onToggle: (next: boolean) => void;
}

const IntegrationCard: React.FC<IntegrationCardProps> = ({
  icon,
  name,
  description,
  enabled,
  onToggle,
}) => {
  return (
    <div className="flex items-start gap-3 rounded-xl ring-1 ring-white/10 bg-zinc-900/70 p-4">
      <div className="shrink-0 w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center text-white">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-white truncate">{name}</div>
          <button
            type="button"
            onClick={() => onToggle(!enabled)}
            className={
              enabled
                ? "inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold bg-emerald-600/30 text-emerald-100 ring-1 ring-emerald-500/40"
                : "inline-flex items-center h-6 px-2 rounded-md text-xs font-semibold bg-zinc-700/60 text-zinc-300 ring-1 ring-white/10"
            }
          >
            {enabled ? "Enabled" : "Disabled"}
          </button>
        </div>
        <p className="mt-1 text-sm text-zinc-300/90">{description}</p>
      </div>
    </div>
  );
};

export default IntegrationCard;
