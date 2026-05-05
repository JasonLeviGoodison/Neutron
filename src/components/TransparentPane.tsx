import React, { useEffect, useRef } from "react";

interface TransparentPaneProps {
  children?: React.ReactNode;
  isSystemLocked?: boolean;
}

const TransparentPane: React.FC<TransparentPaneProps> = ({ children, isSystemLocked = false }) => {
  const clickThroughRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={clickThroughRef}
      className="transparent-pane"
      style={{
        background: isSystemLocked ? "rgba(0, 0, 0, 0.2)" : "transparent",
        height: "100%",
        width: "100%",
        flex: 1,
        transition: "background 0.3s ease",
        pointerEvents: isSystemLocked ? "auto" : "none",
      }}
    >
      {children}
    </div>
  );
};

export default TransparentPane;
