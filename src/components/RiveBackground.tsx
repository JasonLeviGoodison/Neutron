import React, { useEffect, useMemo, useRef } from "react";
import { Rive, Layout, Fit, Alignment, RuntimeLoader } from "@rive-app/webgl2";
import rivePkg from "@rive-app/webgl2/package.json";
import edges from "../assets/edges.riv";

type Props = {
  className?: string;
  artboard?: string;
  stateMachine?: string;
  isEnabled?: boolean;
};

const RiveBackground: React.FC<Props> = ({
  className,
  artboard = "animation",
  stateMachine = "State Machine 1",
  isEnabled = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const riveRef = useRef<Rive | null>(null);
  const layout = useMemo(() => new Layout({ fit: Fit.Cover, alignment: Alignment.Center }), []);

  useEffect(() => {
    const cdnUrl = `https://cdn.jsdelivr.net/npm/@rive-app/webgl2@${rivePkg.version}/rive.wasm`;
    RuntimeLoader.setWasmUrl(cdnUrl);
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    let cancelled = false;
    let ro: ResizeObserver | undefined;
    const resize = () => {
      if (!canvasRef.current) return;
      const dpr = window.devicePixelRatio || 1;
      const el = canvasRef.current.parentElement;
      const width = el ? el.clientWidth : canvasRef.current.clientWidth;
      const height = el ? el.clientHeight : canvasRef.current.clientHeight;
      canvasRef.current.width = Math.max(1, Math.floor(width * dpr));
      canvasRef.current.height = Math.max(1, Math.floor(height * dpr));
      canvasRef.current.style.width = `${width}px`;
      canvasRef.current.style.height = `${height}px`;
    };
    const cleanup = () => {
      if (ro && canvas.parentElement) {
        ro.unobserve(canvas.parentElement);
      }
      window.removeEventListener("resize", resize);
      if (riveRef.current) {
        riveRef.current.stop();
        riveRef.current.cleanup();
        riveRef.current = null;
      }
    };
    if (!isEnabled) {
      cleanup();
      return;
    }
    RuntimeLoader.awaitInstance().then(() => {
      if (cancelled || !canvasRef.current) return;
      const r = new Rive({
        src: edges,
        canvas: canvasRef.current,
        autoplay: true,
        artboard,
        stateMachines: stateMachine,
        layout,
      });
      riveRef.current = r as unknown as Rive;
    });
    resize();
    const el = canvas.parentElement;
    if (el && "ResizeObserver" in window) {
      ro = new ResizeObserver(resize);
      ro.observe(el);
    } else {
      window.addEventListener("resize", resize);
    }

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [artboard, stateMachine, layout, isEnabled]);

  const finalClassName = [className || "h-full w-full", !isEnabled ? "hidden" : ""]
    .filter(Boolean)
    .join(" ");

  return <canvas ref={canvasRef} className={finalClassName} />;
};

export default RiveBackground;
