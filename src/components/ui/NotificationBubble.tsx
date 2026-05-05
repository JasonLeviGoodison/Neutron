import React, { useEffect, useMemo, useState, useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import KeyboardShortcut from "../KeyboardShortcut";
import { splitNotificationText } from "../../lib/notificationText";

type Props = {
  text: string;
  onClick: () => void;
  shortcutKeys: (string | React.ReactNode)[];
  anchorXPercent: number;
  anchorYPercent: number;
};

const NotificationBubble: React.FC<Props> = ({
  text,
  onClick,
  shortcutKeys,
  anchorXPercent,
  anchorYPercent,
}) => {
  const parts = useMemo(() => splitNotificationText(text), [text]);

  const [idx, setIdx] = useState(0);
  const measureARef = useRef<HTMLSpanElement | null>(null);
  const measureBRef = useRef<HTMLSpanElement | null>(null);
  const [maxTextWidth, setMaxTextWidth] = useState<number>(0);

  useEffect(() => {
    setIdx(0);
  }, [text]);

  useEffect(() => {
    if (parts.length <= 1) return;
    if (idx >= parts.length - 1) return;
    const t = window.setTimeout(() => setIdx((i) => Math.min(i + 1, parts.length - 1)), 2000);
    return () => window.clearTimeout(t);
  }, [idx, parts.length]);

  useLayoutEffect(() => {
    const a = measureARef.current?.offsetWidth ?? 0;
    const b = measureBRef.current?.offsetWidth ?? 0;
    const nextMax = Math.max(a, b);
    if (nextMax !== maxTextWidth) setMaxTextWidth(nextMax);
  }, [parts, maxTextWidth]);

  const nearTop = anchorYPercent < 10;
  const onRightSide = anchorXPercent > 50;
  const onLeftSide = anchorXPercent < 50;

  let placement: "top-left" | "top-right" | "bottom-left" | "bottom-right" = "top-left";
  if (nearTop) {
    placement = onLeftSide ? "bottom-right" : "bottom-left";
  } else {
    placement = onLeftSide ? "top-right" : "top-left";
  }

  const containerPos =
    placement === "top-left"
      ? "absolute bottom-full right-full -mb-2 mr-2"
      : placement === "top-right"
      ? "absolute bottom-full left-full -mb-2 ml-2"
      : placement === "bottom-left"
      ? "absolute top-full right-full -mt-2 mr-2"
      : "absolute top-full left-full -mt-2 ml-2";

  return (
    <motion.div
      className={`${containerPos} z-50`}
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.95 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      layout
    >
      <div className="relative px-3 py-2 rounded-xl bg-white text-black text-xs shadow-lg border border-black/10 text-left">
        <div className="absolute -z-10 opacity-0 pointer-events-none whitespace-nowrap">
          <span ref={measureARef} className="whitespace-nowrap">
            {parts[0] ?? ""}
          </span>
          <span ref={measureBRef} className="whitespace-nowrap">
            {parts[1] ?? parts[0] ?? ""}
          </span>
        </div>
        <button
          className="inline-flex items-center justify-start gap-2 whitespace-nowrap"
          onClick={onClick}
          aria-label="Open chat"
        >
          <div
            style={{ width: maxTextWidth || undefined }}
            className="whitespace-nowrap inline-block text-left"
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={idx}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="whitespace-nowrap"
              >
                {parts[idx]}
              </motion.span>
            </AnimatePresence>
          </div>
          <span className="shrink-0 ml-1">
            <KeyboardShortcut keys={shortcutKeys} variant="light" />
          </span>
        </button>
      </div>
    </motion.div>
  );
};

export default NotificationBubble;
