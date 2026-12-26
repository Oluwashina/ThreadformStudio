export function tileFabric(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
  scale = 0.28,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }
  const tileWidth = Math.max(24, Math.round(sourceWidth * scale));
  const tileHeight = Math.max(24, Math.round(sourceHeight * scale));
  for (let y = 0; y < height; y += tileHeight) {
    for (let x = 0; x < width; x += tileWidth) {
      ctx.drawImage(source, x, y, tileWidth, tileHeight);
    }
  }
  return canvas;
}

export function paintFabricMask(
  mask: Uint8Array,
  fabric: HTMLCanvasElement,
  width: number,
  bounds: { x: number; y: number; width: number; height: number },
  opacity: number,
): HTMLCanvasElement {
  const output = document.createElement("canvas");
  output.width = bounds.width;
  output.height = bounds.height;
  const ctx = output.getContext("2d");
  if (!ctx) {
    return output;
  }
  ctx.drawImage(fabric, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
  const image = ctx.getImageData(0, 0, bounds.width, bounds.height);
  const alpha = Math.min(1, Math.max(0.05, opacity));
  for (let row = 0; row < bounds.height; row += 1) {
    for (let column = 0; column < bounds.width; column += 1) {
      const offset = (row * bounds.width + column) * 4;
      if (!mask[(bounds.y + row) * width + (bounds.x + column)]) {
        image.data[offset + 3] = 0;
        continue;
      }
      image.data[offset + 3] = Math.round(image.data[offset + 3] * alpha);
    }
  }
  ctx.putImageData(image, 0, 0);
  return output;
}
