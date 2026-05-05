import { useCallback, useEffect, useRef, useState } from "react";

export interface DragSample {
  x: number;
  y: number;
  t: number;
}

export interface UseFloatingTogglePositionOptions {
  storageKeyY?: string;
  storageKeyX?: string;
  defaultYPercent?: number;
  defaultXPercent?: number;
  snapMarginPx?: number;
  toggleSizePx?: number;
}

export interface UseFloatingTogglePositionResult {
  positionYPercent: number;
  positionXPercent: number;
  isDragging: boolean;
  isSnapping: boolean;
  toggleRef: React.RefObject<HTMLDivElement>;
  onMouseDown: (e: React.MouseEvent) => void;
  onClickGuard: (e: React.MouseEvent) => boolean;
}

export function useFloatingTogglePosition(
  options: UseFloatingTogglePositionOptions = {}
): UseFloatingTogglePositionResult {
  const SNAP_MARGIN_PX = options.snapMarginPx ?? 12;
  const TOGGLE_SIZE_PX = options.toggleSizePx ?? 36;
  const CLICK_TOLERANCE_PX = 5;

  const [position, setPosition] = useState<number>(() => {
    const saved = localStorage.getItem(options.storageKeyY ?? "sidebarTogglePosition");
    return saved ? parseInt(saved) : options.defaultYPercent ?? 85;
  });

  const [positionX, setPositionX] = useState<number>(() => {
    const saved = localStorage.getItem(options.storageKeyX ?? "sidebarTogglePositionX");
    return saved ? parseInt(saved) : options.defaultXPercent ?? 94;
  });

  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const toggleRef = useRef<HTMLDivElement>(null);
  const dragHistoryRef = useRef<DragSample[]>([]);
  const downPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const percentToPx = (percent: number, total: number) => (percent / 100) * total;
  const pxToPercent = (px: number, total: number) => (px / total) * 100;
  const getViewport = () => ({ width: window.innerWidth, height: window.innerHeight });

  const getClampedPositionPx = (xPx: number, yPx: number) => {
    const { width, height } = getViewport();
    const minX = SNAP_MARGIN_PX;
    const maxX = width - TOGGLE_SIZE_PX - SNAP_MARGIN_PX;
    const minY = SNAP_MARGIN_PX;
    const maxY = height - TOGGLE_SIZE_PX - SNAP_MARGIN_PX;
    return { x: clamp(xPx, minX, maxX), y: clamp(yPx, minY, maxY) };
  };

  const recordDragSample = (xPx: number, yPx: number) => {
    const now = performance.now();
    const samples = dragHistoryRef.current;
    samples.push({ x: xPx, y: yPx, t: now });
    const cutoff = now - 150;
    while (samples.length > 2 && samples[0].t < cutoff) samples.shift();
  };

  const computeVelocity = () => {
    const samples = dragHistoryRef.current;
    if (samples.length < 2) return { vx: 0, vy: 0 };
    const first = samples[0];
    const last = samples[samples.length - 1];
    const dt = Math.max(1, last.t - first.t) / 1000;
    return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
  };

  const projectPosition = (xPx: number, yPx: number, vx: number, vy: number) => {
    const projectionTime = 0.25;
    const damping = 0.92;
    const projX = xPx + vx * projectionTime * damping;
    const projY = yPx + vy * projectionTime * damping;
    return getClampedPositionPx(projX, projY);
  };

  const chooseSnapTarget = (xPx: number, yPx: number) => {
    const { width, height } = getViewport();
    const distances = [
      { edge: "left" as const, d: xPx - SNAP_MARGIN_PX },
      { edge: "right" as const, d: width - (xPx + TOGGLE_SIZE_PX) - SNAP_MARGIN_PX },
      { edge: "top" as const, d: yPx - SNAP_MARGIN_PX },
      { edge: "bottom" as const, d: height - (yPx + TOGGLE_SIZE_PX) - SNAP_MARGIN_PX },
    ];
    distances.sort((a, b) => a.d - b.d);
    return distances[0].edge;
  };

  const getSnappedPositionPx = (
    edge: "left" | "right" | "top" | "bottom",
    xPx: number,
    yPx: number
  ) => {
    const { width, height } = getViewport();
    if (edge === "left") return { x: SNAP_MARGIN_PX, y: yPx };
    if (edge === "right") return { x: width - TOGGLE_SIZE_PX - SNAP_MARGIN_PX, y: yPx };
    if (edge === "top") return { x: xPx, y: SNAP_MARGIN_PX };
    return { x: xPx, y: height - TOGGLE_SIZE_PX - SNAP_MARGIN_PX };
  };

  const snapToEdge = (xPx: number, yPx: number) => {
    const { vx, vy } = computeVelocity();
    const projected = projectPosition(xPx, yPx, vx, vy);
    const edge = chooseSnapTarget(projected.x, projected.y);
    const targetPx = getSnappedPositionPx(edge, projected.x, projected.y);
    const { width, height } = getViewport();
    setIsSnapping(true);
    setPosition(pxToPercent(targetPx.y, height));
    setPositionX(pxToPercent(targetPx.x, width));
    dragHistoryRef.current = [];
    window.setTimeout(() => setIsSnapping(false), 260);
  };

  useEffect(() => {
    localStorage.setItem(options.storageKeyY ?? "sidebarTogglePosition", position.toString());
  }, [position, options.storageKeyY]);

  useEffect(() => {
    localStorage.setItem(options.storageKeyX ?? "sidebarTogglePositionX", positionX.toString());
  }, [positionX, options.storageKeyX]);

  useEffect(() => {
    try {
      const savedX = localStorage.getItem(options.storageKeyX ?? "sidebarTogglePositionX");
      if (!savedX) {
        const { width } = getViewport();
        const snappedX = width - TOGGLE_SIZE_PX - SNAP_MARGIN_PX;
        const snappedPercent = pxToPercent(snappedX, width);
        setPositionX(snappedPercent);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = toggleRef.current?.getBoundingClientRect();
    if (!rect) return;
    const offsetY = e.clientY - rect.top;
    const offsetX = e.clientX - rect.left;
    setDragOffsetY(offsetY);
    setDragOffsetX(offsetX);
    setIsDragging(true);
    dragHistoryRef.current = [];
    downPosRef.current = { x: e.clientX, y: e.clientY };
    suppressClickRef.current = false;
  }, []);

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      e.preventDefault();
      const { width, height } = getViewport();
      const newY = e.clientY - dragOffsetY;
      const newX = e.clientX - dragOffsetX;
      const clamped = getClampedPositionPx(newX, newY);
      recordDragSample(clamped.x, clamped.y);
      setPosition(pxToPercent(clamped.y, height));
      setPositionX(pxToPercent(clamped.x, width));
    },
    [isDragging, dragOffsetX, dragOffsetY]
  );

  const onMouseUp = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      e.preventDefault();
      setIsDragging(false);
      if (downPosRef.current) {
        const dx = e.clientX - downPosRef.current.x;
        const dy = e.clientY - downPosRef.current.y;
        const moved = Math.hypot(dx, dy);
        suppressClickRef.current = moved > CLICK_TOLERANCE_PX;
      }
      const { width, height } = getViewport();
      const currentXpx = percentToPx(positionX, width);
      const currentYpx = percentToPx(position, height);
      snapToEdge(currentXpx, currentYpx);
    },
    [isDragging, position, positionX]
  );

  useEffect(() => {
    if (!isDragging) return;
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isDragging, onMouseMove, onMouseUp]);

  const onClickGuard = useCallback(
    (e: React.MouseEvent) => {
      if (suppressClickRef.current || isDragging) {
        e.preventDefault();
        e.stopPropagation();
        suppressClickRef.current = false;
        return true;
      }
      return false;
    },
    [isDragging]
  );

  return {
    positionYPercent: position,
    positionXPercent: positionX,
    isDragging,
    isSnapping,
    toggleRef,
    onMouseDown,
    onClickGuard,
  };
}

export default useFloatingTogglePosition;
