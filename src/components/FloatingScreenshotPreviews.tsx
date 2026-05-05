import React from "react";
import { X, Plus } from "lucide-react";

interface FloatingScreenshotPreviewsProps {
  screenshots: string[];
  onRemoveScreenshot: (index: number) => void;
  onClearAllScreenshots: () => void;
  onAddScreenshot: () => void;
  isAgentRunning: boolean;
  isSidebarVisible: boolean;
  maxScreenshots?: number;
}

const FloatingScreenshotPreviews: React.FC<FloatingScreenshotPreviewsProps> = ({
  screenshots,
  onRemoveScreenshot,
  onClearAllScreenshots,
  onAddScreenshot,
  isAgentRunning,
  isSidebarVisible,
  maxScreenshots = 5,
}) => {
  // Don't show if no screenshots or if sidebar is visible (sidebar handles display)
  if (screenshots.length === 0 || isSidebarVisible) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        bottom: "20px",
        right: "20px",
        zIndex: 1000,
        background: "rgba(15, 15, 18, 0.95)",
        border: "1px solid rgba(39, 39, 42, 0.5)",
        borderRadius: "12px",
        padding: "12px",
        backdropFilter: "blur(12px)",
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
        pointerEvents: "auto",
        maxWidth: "400px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "4px",
          }}
        >
          <span
            style={{
              color: "#a1a1aa",
              fontSize: "0.8rem",
              fontWeight: "500",
            }}
          >
            Screenshots ({screenshots.length})
          </span>
        </div>

        {/* Screenshot previews and add button */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            alignItems: "center",
          }}
        >
          {/* Screenshot previews */}
          {screenshots.map((screenshot, index) => (
            <div
              key={index}
              style={{
                position: "relative",
                width: 64,
                height: 36,
                borderRadius: 6,
                overflow: "hidden",
                border: "1px solid #27272a",
                boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
              }}
            >
              <img
                src={screenshot}
                alt={`Screenshot ${index + 1}`}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <button
                onClick={() => onRemoveScreenshot(index)}
                style={{
                  position: "absolute",
                  top: 2,
                  right: 2,
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  border: "none",
                  background: "rgba(0,0,0,0.7)",
                  color: "#e4e4e7",
                  fontSize: 10,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  lineHeight: 1,
                }}
                title="Remove screenshot"
              >
                ×
              </button>
            </div>
          ))}

          {/* Add screenshot button */}
          {screenshots.length < maxScreenshots && (
            <button
              onClick={onAddScreenshot}
              disabled={isAgentRunning}
              title={isAgentRunning ? "Agent is running..." : "Add screenshot (Cmd/Ctrl+E)"}
              style={{
                width: 64,
                height: 36,
                borderRadius: 6,
                border: "2px dashed #27272a",
                background: "rgba(24, 24, 27, 0.6)",
                color: isAgentRunning ? "#666" : "#a1a1aa",
                cursor: isAgentRunning ? "not-allowed" : "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "2px",
                transition: "all 0.2s ease",
                opacity: isAgentRunning ? 0.5 : 1,
              }}
              onMouseEnter={(e) => {
                if (!isAgentRunning) {
                  e.currentTarget.style.borderColor = "#3f3f46";
                  e.currentTarget.style.background = "rgba(39, 39, 42, 0.8)";
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#27272a";
                e.currentTarget.style.background = "rgba(24, 24, 27, 0.6)";
              }}
            >
              <Plus size={12} />
              <span style={{ fontSize: "0.6rem", fontWeight: "500" }}>Add</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FloatingScreenshotPreviews;
