import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface ScreenCropperProps {
  image: string;
  onComplete: (croppedDataUrl: string) => void;
  onCancel: () => void;
}

const ScreenCropper: React.FC<ScreenCropperProps> = ({ image, onComplete, onCancel }) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [end, setEnd] = useState<{ x: number; y: number } | null>(null);

  const rect = useMemo(() => {
    if (!start || !end) return null;
    const x = Math.min(start.x, end.x);
    const y = Math.min(start.y, end.y);
    const w = Math.abs(end.x - start.x);
    const h = Math.abs(end.y - start.y);
    return { x, y, w, h };
  }, [start, end]);

  const getRelativePoint = useCallback((clientX: number, clientY: number) => {
    const img = imgRef.current;
    if (!img) return { x: 0, y: 0 };
    const r = img.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - r.left, r.width));
    const y = Math.max(0, Math.min(clientY - r.top, r.height));
    return { x, y };
  }, []);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      setIsDragging(true);
      setStart(getRelativePoint(e.clientX, e.clientY));
      setEnd(getRelativePoint(e.clientX, e.clientY));
      e.preventDefault();
      e.stopPropagation();
    },
    [getRelativePoint]
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      setEnd(getRelativePoint(e.clientX, e.clientY));
      e.preventDefault();
      e.stopPropagation();
    },
    [isDragging, getRelativePoint]
  );

  const finishCrop = useCallback(() => {
    const img = imgRef.current;
    if (!img || !rect) return;

    const naturalW = img.naturalWidth;
    const naturalH = img.naturalHeight;
    const rendered = img.getBoundingClientRect();

    const scaleX = naturalW / rendered.width;
    const scaleY = naturalH / rendered.height;

    const sx = Math.round(rect.x * scaleX);
    const sy = Math.round(rect.y * scaleY);
    const sw = Math.round(rect.w * scaleX);
    const sh = Math.round(rect.h * scaleY);

    if (sw <= 0 || sh <= 0) return;

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const dataUrl = canvas.toDataURL("image/png");
    onComplete(dataUrl);
  }, [rect, onComplete]);

  const onMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      setIsDragging(false);
      setEnd(getRelativePoint(e.clientX, e.clientY));
      setTimeout(() => {
        finishCrop();
      }, 0);
      e.preventDefault();
      e.stopPropagation();
    },
    [isDragging, getRelativePoint, finishCrop]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100000]"
      style={{
        backgroundColor: "rgba(0,0,0,0.75)",
        cursor: isDragging ? "crosshair" : "crosshair",
      }}
    >
      <div
        className="absolute inset-0 flex items-center justify-center select-none"
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
      >
        <img
          ref={imgRef}
          src={image}
          alt="Screenshot"
          className="max-w-none"
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
          draggable={false}
        />
        {rect ? (
          <div
            className="absolute border-2 border-white/90"
            style={{
              left: rect.x + (imgRef.current ? imgRef.current.getBoundingClientRect().left : 0),
              top: rect.y + (imgRef.current ? imgRef.current.getBoundingClientRect().top : 0),
              width: rect.w,
              height: rect.h,
              boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)",
              pointerEvents: "none",
            }}
          />
        ) : null}
      </div>
      <div className="absolute top-3 left-1/2 -translate-x-1/2 text-white text-sm px-3 py-1.5 rounded-full bg-black/50">
        Drag to select an area. Press Esc to cancel.
      </div>
      <button
        className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-white text-black text-sm shadow"
        onClick={onCancel}
        title="Cancel"
      >
        Cancel
      </button>
    </div>
  );
};

export default ScreenCropper;
