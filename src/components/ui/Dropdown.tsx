import React, { useEffect, useRef } from "react";
import GlassySurface from "../GlassySurface";

interface DropdownProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  placement?: "bottom" | "top"; // bottom: dropdown, top: dropup
}

export const Dropdown: React.FC<DropdownProps> = ({
  isOpen,
  onClose,
  children,
  className,
  placement = "bottom",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isOpen) return;
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (!isOpen) return;
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const positionClasses = placement === "top" ? "bottom-full mb-2" : "top-full mt-2";

  return (
    <div ref={containerRef} className={`absolute right-0 ${positionClasses} ${className || ""}`}>
      <GlassySurface
        variant="light"
        className="w-64 rounded-2xl overflow-hidden z-50 backdrop-blur-[42px]"
      >
        <div className="text-[#212121]">{children}</div>
      </GlassySurface>
    </div>
  );
};

interface DropdownItemProps {
  onClick?: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const DropdownItem: React.FC<DropdownItemProps> = ({
  onClick,
  children,
  disabled,
  className,
}) => {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between transition-colors rounded-lg
        ${disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-zinc-100"} ${className || ""}
      `}
    >
      {children}
    </button>
  );
};

export const DropdownSeparator: React.FC = () => <div className="my-1 h-px bg-zinc-300" />;

export const DropdownLabel: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className,
  children,
}) => {
  return (
    <div
      className={`px-3 py-1.5 text-[10px] uppercase tracking-wider text-zinc-400/80 ${
        className || ""
      }`}
    >
      {children}
    </div>
  );
};
