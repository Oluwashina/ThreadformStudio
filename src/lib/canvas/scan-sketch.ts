export async function cleanupSketchPhoto(src: string): Promise<{ src: string; width: number; height: number }> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const next = new Image();
    next.onload = () => resolve(next);
    next.onerror = () => reject(new Error("Unable to read the sketch photo."));
    next.src = src;
  });

  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Unable to clean the sketch photo.");
  }
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const gray = pixels.data[index] * 0.3 + pixels.data[index + 1] * 0.59 + pixels.data[index + 2] * 0.11;
    const ink = gray < 168 ? Math.max(0, gray - 18) : 255;
    pixels.data[index] = ink;
    pixels.data[index + 1] = ink;
    pixels.data[index + 2] = ink;
    pixels.data[index + 3] = ink > 248 ? 0 : 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return {
    src: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
  };
}
