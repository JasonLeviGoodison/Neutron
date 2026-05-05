import React from "react";

type GlassButtonProps = {
  children?: React.ReactNode;
  className?: string;
  onClick?: () => void;
  title?: string;
  asCircle?: boolean;
  disabled?: boolean;
  variant?: "default" | "danger";
};

const GlassButton: React.FC<GlassButtonProps> = ({
  children,
  className,
  onClick,
  title,
  asCircle,
  disabled,
  variant = "default",
}) => {
  const baseClasses = [
    "inline-flex items-center justify-center transition-all text-[15px]",
    asCircle ? "rounded-[30px] h-8 w-8 px-0" : "rounded-[30px] h-8 px-3",
    disabled ? "opacity-50 cursor-not-allowed" : "",
  ];
  const variantClasses =
    variant === "danger"
      ? "bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[0_8px_20px_rgba(248,113,113,0.35)] hover:from-red-500 hover:to-red-600"
      : "bg-gradient-to-b from-[rgba(255,255,255,0.56)] to-[rgba(255,255,255,0.28)] shadow-[0_1px_2px_rgba(0,0,0,0.08),_inset_0_1px_2px_rgba(255,255,255,0.25)] text-[#212121] hover:from-[rgba(255,255,255,0.7)] hover:to-[rgba(255,255,255,0.4)]";

  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={[...baseClasses, variantClasses, className || ""].filter(Boolean).join(" ")}
    >
      {children}
    </button>
  );
};

export default GlassButton;
