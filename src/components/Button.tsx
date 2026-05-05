import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
  className?: string;
  loading?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  variant = "default",
  size = "md",
  children,
  className = "",
  disabled,
  loading = false,
  ...props
}) => {
  // Base classes for all buttons
  const baseClasses =
    "inline-flex items-center justify-center rounded-lg font-semibold cursor-pointer transition-all duration-200 ease-in-out tracking-tight border outline-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2";

  // Variant classes
  const variantClasses = {
    default:
      "bg-transparent text-white border-white/20 hover:bg-white/10 hover:border-white/30 hover:-translate-y-0.5 active:translate-y-0 disabled:hover:translate-y-0",
    secondary:
      "bg-gradient-to-br from-zinc-800 to-zinc-900 text-white border-zinc-800/80 hover:from-zinc-900 hover:to-zinc-950 hover:border-zinc-600/80 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none",
    outline:
      "bg-transparent text-white border-zinc-800/80 hover:bg-zinc-800/60 hover:border-zinc-600/80 hover:-translate-y-0.5 active:translate-y-0 disabled:hover:translate-y-0",
    ghost:
      "bg-transparent text-white border-transparent hover:bg-zinc-800/40 hover:-translate-y-0.5 active:translate-y-0 disabled:hover:translate-y-0",
    destructive:
      "bg-gradient-to-br from-red-600 to-red-700 text-white border-red-600/80 hover:from-red-700 hover:to-red-800 hover:border-red-700/90 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-red-600/30 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none",
  };

  // Size classes
  const sizeClasses = {
    sm: "px-3 py-2 text-sm gap-1.5",
    md: "px-5 py-3 text-[0.95rem] gap-2",
    lg: "px-6 py-4 text-base gap-2.5",
  };

  // Disabled classes
  const disabledClasses =
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none";

  const combinedClasses =
    `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${disabledClasses} ${className}`.trim();

  return (
    <button className={combinedClasses} disabled={disabled || loading} {...props}>
      {loading ? (
        <>
          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="m15.84 7.16-.08.08-1.77 1.77-.08.08a3 3 0 1 1-4.24 4.24l-.08-.08-1.77-1.77-.08-.08a6 6 0 1 0 8.48-8.48Z"
            ></path>
          </svg>
          Loading...
        </>
      ) : (
        children
      )}
    </button>
  );
};

export default Button;
