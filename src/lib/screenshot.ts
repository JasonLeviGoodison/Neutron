export type SolveRegion = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export async function loadImageFromBase64(base64Png: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = `data:image/png;base64,${stripDataUrlPrefix(base64Png)}`;
  });
}

export function stripDataUrlPrefix(data: string): string {
  if (!data) return data;
  if (data.startsWith("data:image")) {
    const comma = data.indexOf(",");
    return data.slice(comma + 1);
  }
  return data;
}

export async function cropBase64ToRegion(
  base64Png: string,
  region: SolveRegion,
  sourceViewport: { width: number; height: number }
): Promise<string> {
  const img = await loadImageFromBase64(base64Png);

  const scaleX = img.naturalWidth / sourceViewport.width;
  const scaleY = img.naturalHeight / sourceViewport.height;

  const sx = Math.max(0, Math.round(region.x * scaleX));
  const sy = Math.max(0, Math.round(region.y * scaleY));
  const sw = Math.max(1, Math.round(region.width * scaleX));
  const sh = Math.max(1, Math.round(region.height * scaleY));

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas.toDataURL("image/png");
}

export async function captureCurrentDisplay(): Promise<{
  base64: string;
  imageWidth: number;
  imageHeight: number;
}> {
  const base64 = await window.electronAPI.takeScreenshot();
  const img = await loadImageFromBase64(base64);
  return { base64, imageWidth: img.naturalWidth, imageHeight: img.naturalHeight };
}
