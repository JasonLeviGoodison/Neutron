import React from "react";
import { createPortal } from "react-dom";

type HoverPreviewProps = {
  children: React.ReactNode;
  content: string | null | undefined;
  header?: string;
};

const HoverPreview: React.FC<HoverPreviewProps> = ({ children, content, header }) => {
  const triggerRef = React.useRef<HTMLDivElement>(null);
  const tooltipRef = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);
  const [position, setPosition] = React.useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const updatePosition = React.useCallback(() => {
    if (!triggerRef.current || !tooltipRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const tooltipEl = tooltipRef.current;

    const gap = 8;
    const desiredTop = rect.top - tooltipEl.offsetHeight - gap;
    const renderAbove = desiredTop >= 8;

    let top = renderAbove ? desiredTop : rect.bottom + gap;

    // Position left aligned to trigger, but keep within viewport
    let left = rect.left;
    const tooltipWidth = tooltipEl.offsetWidth;
    const viewportWidth = window.innerWidth;
    if (left + tooltipWidth + 8 > viewportWidth) {
      left = Math.max(8, viewportWidth - tooltipWidth - 8);
    }

    // Ensure not off-screen on the left
    left = Math.max(8, left);

    setPosition({ top: Math.max(8, top), left });
  }, []);

  React.useEffect(() => {
    if (!visible) return;
    updatePosition();
    const onScroll = () => updatePosition();
    const onResize = () => updatePosition();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [visible, updatePosition]);

  if (!content) return <>{children}</>;

  return (
    <div
      ref={triggerRef}
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}
      {visible &&
        createPortal(
          <div
            ref={tooltipRef}
            className="pointer-events-none z-[9999] fixed"
            style={{ top: position.top, left: position.left }}
          >
            <div className="max-w-2xl min-w-[28rem] max-h-96 overflow-auto rounded-xl border border-zinc-600/50 bg-zinc-900/80 backdrop-blur-sm shadow-2xl ring-1 ring-white/10">
              {header && (
                <div className="px-4 py-3 border-b border-zinc-600/50 text-[11px] font-semibold tracking-wide uppercase text-zinc-300 bg-gradient-to-r from-zinc-800/80 to-zinc-900/80 rounded-t-xl">
                  {header}
                </div>
              )}
              <div className="p-4">
                <div className="text-sm text-zinc-100 whitespace-pre-wrap break-words leading-relaxed">
                  {content}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default HoverPreview;
