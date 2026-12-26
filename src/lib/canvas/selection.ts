import type { SelectionCombine } from "@/types/studio";

export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function emptyMask(width: number, height: number): Uint8Array {
  return new Uint8Array(width * height);
}

export function cloneMask(mask: Uint8Array): Uint8Array {
  return new Uint8Array(mask);
}

export function maskHasPixels(mask: Uint8Array | null): boolean {
  if (!mask) {
    return false;
  }
  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index]) {
      return true;
    }
  }
  return false;
}

export function maskBounds(mask: Uint8Array, width: number, height: number): SelectionBounds | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y * width + x]) {
        continue;
      }
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) {
    return null;
  }
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

export function combineMasks(
  current: Uint8Array | null,
  incoming: Uint8Array,
  mode: SelectionCombine,
): Uint8Array {
  if (!current || mode === "replace") {
    return cloneMask(incoming);
  }
  const next = cloneMask(current);
  for (let index = 0; index < next.length; index += 1) {
    if (mode === "add") {
      next[index] = next[index] || incoming[index] ? 1 : 0;
    } else {
      next[index] = next[index] && !incoming[index] ? 1 : 0;
    }
  }
  return next;
}

export function invertMask(mask: Uint8Array): Uint8Array {
  const next = new Uint8Array(mask.length);
  for (let index = 0; index < mask.length; index += 1) {
    next[index] = mask[index] ? 0 : 1;
  }
  return next;
}

export function fillRectMask(
  width: number,
  height: number,
  x: number,
  y: number,
  rectWidth: number,
  rectHeight: number,
): Uint8Array {
  const mask = emptyMask(width, height);
  const left = Math.max(0, Math.floor(Math.min(x, x + rectWidth)));
  const top = Math.max(0, Math.floor(Math.min(y, y + rectHeight)));
  const right = Math.min(width - 1, Math.ceil(Math.max(x, x + rectWidth)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(y, y + rectHeight)));
  for (let row = top; row <= bottom; row += 1) {
    for (let column = left; column <= right; column += 1) {
      mask[row * width + column] = 1;
    }
  }
  return mask;
}

function pointInPolygon(x: number, y: number, points: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const xi = points[i].x;
    const yi = points[i].y;
    const xj = points[j].x;
    const yj = points[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 0.00001) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

export function fillPolygonMask(
  width: number,
  height: number,
  points: { x: number; y: number }[],
): Uint8Array {
  const mask = emptyMask(width, height);
  if (points.length < 3) {
    return mask;
  }
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const left = Math.max(0, Math.floor(minX));
  const top = Math.max(0, Math.floor(minY));
  const right = Math.min(width - 1, Math.ceil(maxX));
  const bottom = Math.min(height - 1, Math.ceil(maxY));
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      if (pointInPolygon(x + 0.5, y + 0.5, points)) {
        mask[y * width + x] = 1;
      }
    }
  }
  return mask;
}

function colorDistance(
  data: Uint8ClampedArray,
  index: number,
  red: number,
  green: number,
  blue: number,
  alpha: number,
): number {
  return (
    Math.abs(data[index] - red) +
    Math.abs(data[index + 1] - green) +
    Math.abs(data[index + 2] - blue) +
    Math.abs(data[index + 3] - alpha)
  );
}

export function magicWandMask(
  image: ImageData,
  startX: number,
  startY: number,
  tolerance: number,
): Uint8Array {
  const { width, height, data } = image;
  const mask = emptyMask(width, height);
  const x0 = Math.max(0, Math.min(width - 1, Math.round(startX)));
  const y0 = Math.max(0, Math.min(height - 1, Math.round(startY)));
  const start = (y0 * width + x0) * 4;
  const red = data[start];
  const green = data[start + 1];
  const blue = data[start + 2];
  const alpha = data[start + 3];
  const limit = Math.max(1, tolerance) * 4;
  const stack = [y0 * width + x0];
  const seen = new Uint8Array(width * height);

  while (stack.length > 0) {
    const index = stack.pop();
    if (index === undefined || seen[index]) {
      continue;
    }
    seen[index] = 1;
    if (colorDistance(data, index * 4, red, green, blue, alpha) > limit) {
      continue;
    }
    mask[index] = 1;
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) stack.push(index - 1);
    if (x < width - 1) stack.push(index + 1);
    if (y > 0) stack.push(index - width);
    if (y < height - 1) stack.push(index + width);
  }

  return mask;
}

export function maskToCanvas(mask: Uint8Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }
  const image = ctx.createImageData(width, height);
  for (let index = 0; index < mask.length; index += 1) {
    if (!mask[index]) {
      continue;
    }
    const offset = index * 4;
    image.data[offset] = 28;
    image.data[offset + 1] = 25;
    image.data[offset + 2] = 23;
    image.data[offset + 3] = 48;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function clipCanvasToSelection(
  canvas: HTMLCanvasElement,
  mask: Uint8Array,
  width: number,
  height: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const scaleX = width / canvas.width;
  const scaleY = height / canvas.height;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const mx = Math.max(0, Math.min(width - 1, Math.floor(x * scaleX)));
      const my = Math.max(0, Math.min(height - 1, Math.floor(y * scaleY)));
      if (!mask[my * width + mx]) {
        image.data[(y * canvas.width + x) * 4 + 3] = 0;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

export function extractMaskedRegion(
  source: HTMLCanvasElement,
  mask: Uint8Array,
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; bounds: SelectionBounds } | null {
  const bounds = maskBounds(mask, width, height);
  if (!bounds) {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = bounds.width;
  canvas.height = bounds.height;
  const ctx = canvas.getContext("2d");
  const sourceCtx = source.getContext("2d");
  if (!ctx || !sourceCtx) {
    return null;
  }
  const pixels = sourceCtx.getImageData(bounds.x, bounds.y, bounds.width, bounds.height);
  for (let y = 0; y < bounds.height; y += 1) {
    for (let x = 0; x < bounds.width; x += 1) {
      if (!mask[(bounds.y + y) * width + (bounds.x + x)]) {
        pixels.data[(y * bounds.width + x) * 4 + 3] = 0;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return { canvas, bounds };
}

export function punchSelectionHole(
  source: HTMLCanvasElement,
  mask: Uint8Array,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const sourceCtx = source.getContext("2d");
  if (!ctx || !sourceCtx) {
    return source;
  }
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, width, height);
  for (let index = 0; index < mask.length; index += 1) {
    if (mask[index]) {
      image.data[index * 4 + 3] = 0;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function selectionOutline(
  mask: Uint8Array,
  width: number,
  height: number,
): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y * width + x]) {
        continue;
      }
      const edge =
        x === 0 ||
        y === 0 ||
        x === width - 1 ||
        y === height - 1 ||
        !mask[y * width + x - 1] ||
        !mask[y * width + x + 1] ||
        !mask[(y - 1) * width + x] ||
        !mask[(y + 1) * width + x];
      if (edge) {
        points.push({ x, y });
      }
    }
  }
  return points;
}
