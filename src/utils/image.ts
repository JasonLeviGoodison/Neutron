export function calculateDownsampledSize(
  screenWidth: number,
  screenHeight: number,
  maxDimension: number = 1920
): [number, number] {
  let thumbnailWidth = screenWidth;
  let thumbnailHeight = screenHeight;

  if (screenWidth > maxDimension || screenHeight > maxDimension) {
    const scale = maxDimension / Math.max(screenWidth, screenHeight);
    thumbnailWidth = Math.round(screenWidth * scale);
    thumbnailHeight = Math.round(screenHeight * scale);
  }

  return [thumbnailWidth, thumbnailHeight];
}

export function approximateBase64BinarySizeMB(base64Data: string): number {
  return (base64Data.length * 0.75) / (1024 * 1024);
}
