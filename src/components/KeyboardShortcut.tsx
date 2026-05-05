import React from "react";
import { Command } from "lucide-react";

interface KeyboardShortcutProps {
  keys: (string | React.ReactNode)[];
  isWindows?: boolean;
  variant?: "dark" | "light";
}

const KeyboardShortcut: React.FC<KeyboardShortcutProps> = ({
  keys,
  isWindows = false,
  variant = "dark",
}) => {
  const keyStyle =
    variant === "light"
      ? {
          background: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(0, 0, 0, 0.08)",
          borderRadius: "8px",
          boxShadow: "0 1px 0 rgba(255,255,255,0.6) inset, 0 2px 8px rgba(0,0,0,0.12)",
          color: "#111827",
          fontSize: "12px",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'SF Pro Display', 'Helvetica Neue', sans-serif",
          fontWeight: "600",
          padding: "2px 8px",
          minWidth: "22px",
          height: "22px",
          textAlign: "center" as const,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all 0.2s ease",
        }
      : {
          background: "rgba(0, 0, 0, 0.75)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          borderRadius: "6px",
          boxShadow:
            "0 4px 16px rgba(0, 0, 0, 0.2), 0 1px 2px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
          color: "#f5f5f5",
          fontSize: "10px",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'SF Pro Display', 'Helvetica Neue', sans-serif",
          fontWeight: "600",
          padding: "4px 8px",
          minWidth: "20px",
          height: "20px",
          textAlign: "center" as const,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all 0.2s ease",
        };

  const commandKeyStyle = {
    ...keyStyle,
    padding: "4px 6px",
    minWidth: "20px",
    height: "20px",
  };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: variant === "light" ? "8px" : "6px",
      }}
    >
      {keys.map((key, index) => (
        <React.Fragment key={index}>
          {index > 0 && (
            <span
              style={{
                fontSize: variant === "light" ? "12px" : "10px",
                color: variant === "light" ? "#9ca3af" : "#808080",
                fontWeight: "500",
              }}
            >
              +
            </span>
          )}
          <kbd style={key === "Cmd" ? commandKeyStyle : keyStyle}>
            {key === "Cmd" ? <Command size={11} /> : key}
          </kbd>
        </React.Fragment>
      ))}
    </span>
  );
};

export default KeyboardShortcut;
