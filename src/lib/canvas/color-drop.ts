import { brushForStroke } from "@/lib/canvas/brushes";
import { tileFabric } from "@/lib/canvas/fabric";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import { normalizeHex } from "@/lib/color";
import type { CanvasDocument, Layer, ShapeObject, StrokeObject } from "@/types/studio";

const DEFAULT_GAP_CLOSE = 4;
const LEAK_RATIO = 0.86;

export interface FillOptions {
  tolerance?: number;
  sampleAll?: boolean;
  gapClose?: number;
  kind?: "solid" | "linear" | "radial" | "fabric";
  endX?: number;
  endY?: number;
  secondaryColor?: string;
  selection?: Uint8Array | null;
  fabric?: CanvasImageSource | null;
  fabricWidth?: number;
  fabricHeight?: number;
}

export interface ColorDropResult {
  blob: Blob;
  x: number;
  y: number;
  width: number;
  height: number;
}

function isBoundaryLayer(layer: Layer): boolean {
  return layer.visible && (layer.kind === "drawing" || layer.kind === "garment" || layer.kind === "color");
}

function strokeShape(ctx: CanvasRenderingContext2D, object: ShapeObject, gapClose: number): void {
  ctx.save();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = object.strokeWidth + gapClose;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = 1;
  ctx.translate(object.x + object.width / 2, object.y + object.height / 2);
  ctx.rotate(((object.rotation ?? 0) * Math.PI) / 180);
  ctx.beginPath();
  if (object.shape === "rect") {
    ctx.rect(-object.width / 2, -object.height / 2, object.width, object.height);
  } else if (object.shape === "ellipse") {
    ctx.ellipse(0, 0, Math.abs(object.width) / 2, Math.abs(object.height) / 2, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-object.width / 2, -object.height / 2);
    ctx.lineTo(object.width / 2, object.height / 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBoundaries(
  ctx: CanvasRenderingContext2D,
  documentState: CanvasDocument,
  options: FillOptions,
  activeLayerId?: string | null,
): void {
  const gapClose = options.gapClose ?? DEFAULT_GAP_CLOSE;
  for (const layer of documentState.layers) {
    if (!layer.visible) {
      continue;
    }
    if (options.sampleAll === false && activeLayerId && layer.id !== activeLayerId) {
      continue;
    }
    if (options.sampleAll !== false && !isBoundaryLayer(layer) && layer.id !== activeLayerId) {
      continue;
    }
    for (const object of layer.objects) {
      if (object.type === "stroke" && object.tool !== "eraser") {
        const widened: StrokeObject = {
          ...object,
          strokeWidth: object.strokeWidth + gapClose,
        };
        drawVariableStroke(ctx, widened.points, widened.strokeWidth, "#000000", 1, "source-over", brushForStroke(object));
      } else if (object.type === "shape") {
        strokeShape(ctx, object, gapClose);
      }
    }
  }
}

function findOpenPixel(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
): { x: number; y: number } | null {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
  if (inside(startX, startY) && alpha[(startY * width + startX) * 4 + 3] < 40) {
    return { x: startX, y: startY };
  }

  for (let radius = 1; radius <= 10; radius += 1) {
    for (let y = startY - radius; y <= startY + radius; y += 1) {
      for (let x = startX - radius; x <= startX + radius; x += 1) {
        if (!inside(x, y)) {
          continue;
        }
        if (Math.max(Math.abs(x - startX), Math.abs(y - startY)) !== radius) {
          continue;
        }
        if (alpha[(y * width + x) * 4 + 3] < 40) {
          return { x, y };
        }
      }
    }
  }

  return null;
}

function floodMask(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  tolerance: number,
  selection?: Uint8Array | null,
): { filled: Uint8Array; count: number; minX: number; minY: number; maxX: number; maxY: number } {
  const filled = new Uint8Array(width * height);
  const stack = [startY * width + startX];
  let count = 0;
  let minX = startX;
  let minY = startY;
  let maxX = startX;
  let maxY = startY;
  const cutoff = Math.max(8, Math.min(250, 255 - tolerance));

  while (stack.length > 0) {
    const index = stack.pop();
    if (index === undefined || filled[index]) {
      continue;
    }
    const x = index % width;
    const y = (index - x) / width;
    if (selection && !selection[index]) {
      continue;
    }
    if (alpha[index * 4 + 3] >= cutoff) {
      continue;
    }

    filled[index] = 1;
    count += 1;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);

    if (x > 0) stack.push(index - 1);
    if (x < width - 1) stack.push(index + 1);
    if (y > 0) stack.push(index - width);
    if (y < height - 1) stack.push(index + width);
  }

  return { filled, count, minX, minY, maxX, maxY };
}

function parseRgb(color: string): { red: number; green: number; blue: number } {
  const hex = normalizeHex(color) ?? "#1c1917";
  return {
    red: Number.parseInt(hex.slice(1, 3), 16),
    green: Number.parseInt(hex.slice(3, 5), 16),
    blue: Number.parseInt(hex.slice(5, 7), 16),
  };
}

export async function colorDropFill(
  documentState: CanvasDocument,
  x: number,
  y: number,
  color: string,
  opacity: number,
  options: FillOptions = {},
  activeLayerId?: string | null,
): Promise<ColorDropResult | { error: string }> {
  const width = documentState.width;
  const height = documentState.height;
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const maskContext = mask.getContext("2d", { willReadFrequently: true });
  if (!maskContext) {
    return { error: "ColorDrop could not read the canvas." };
  }

  drawBoundaries(maskContext, documentState, options, activeLayerId);
  const maskData = maskContext.getImageData(0, 0, width, height).data;
  const startX = Math.round(x);
  const startY = Math.round(y);
  const open = findOpenPixel(maskData, width, height, startX, startY);
  if (!open) {
    return { error: "Tap inside a closed outline to fill it." };
  }

  const region = floodMask(maskData, width, height, open.x, open.y, options.tolerance ?? 48, options.selection);
  if (region.count === 0) {
    return { error: "Tap inside a closed outline to fill it." };
  }
  const touchesEdge =
    region.minX <= 0 || region.minY <= 0 || region.maxX >= width - 1 || region.maxY >= height - 1;
  if (touchesEdge || region.count > width * height * LEAK_RATIO) {
    return { error: "Close the outline, then tap inside it." };
  }

  const cropWidth = region.maxX - region.minX + 1;
  const cropHeight = region.maxY - region.minY + 1;
  const output = document.createElement("canvas");
  output.width = cropWidth;
  output.height = cropHeight;
  const outputContext = output.getContext("2d");
  if (!outputContext) {
    return { error: "ColorDrop could not write the fill." };
  }

  const startColor = parseRgb(color);
  const endColor = parseRgb(options.secondaryColor ?? color);
  const alpha = Math.round(Math.min(1, Math.max(0.05, opacity)) * 255);
  const image = outputContext.createImageData(cropWidth, cropHeight);
  const endX = options.endX ?? x + cropWidth;
  const endY = options.endY ?? y;
  const span = Math.max(1, Math.hypot(endX - x, endY - y));

  for (let row = region.minY; row <= region.maxY; row += 1) {
    for (let column = region.minX; column <= region.maxX; column += 1) {
      if (!region.filled[row * width + column]) {
        continue;
      }
      const offset = ((row - region.minY) * cropWidth + (column - region.minX)) * 4;
      let mix = 0;
      if (options.kind === "linear") {
        mix = Math.max(0, Math.min(1, ((column - x) * (endX - x) + (row - y) * (endY - y)) / (span * span)));
      } else if (options.kind === "radial") {
        mix = Math.max(0, Math.min(1, Math.hypot(column - x, row - y) / span));
      }
      image.data[offset] = Math.round(startColor.red + (endColor.red - startColor.red) * mix);
      image.data[offset + 1] = Math.round(startColor.green + (endColor.green - startColor.green) * mix);
      image.data[offset + 2] = Math.round(startColor.blue + (endColor.blue - startColor.blue) * mix);
      image.data[offset + 3] = alpha;
    }
  }

  outputContext.putImageData(image, 0, 0);
  if (options.kind === "fabric" && options.fabric) {
    const tiled = tileFabric(
      options.fabric,
      options.fabricWidth ?? cropWidth,
      options.fabricHeight ?? cropHeight,
      width,
      height,
    );
    outputContext.globalCompositeOperation = "source-in";
    outputContext.drawImage(tiled, region.minX, region.minY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  }
  const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, "image/png"));
  if (!blob) {
    return { error: "ColorDrop could not save the fill." };
  }

  return {
    blob,
    x: region.minX,
    y: region.minY,
    width: cropWidth,
    height: cropHeight,
  };
}

export async function lassoFill(
  width: number,
  height: number,
  points: { x: number; y: number }[],
  color: string,
  opacity: number,
  selection?: Uint8Array | null,
  options?: FillOptions,
): Promise<ColorDropResult | { error: string }> {
  if (points.length < 3) {
    return { error: "Draw a closed shape to fill it." };
  }
  const { fillPolygonMask, maskBounds } = await import("@/lib/canvas/selection");
  const mask = fillPolygonMask(width, height, points);
  if (selection) {
    for (let index = 0; index < mask.length; index += 1) {
      mask[index] = mask[index] && selection[index] ? 1 : 0;
    }
  }
  const bounds = maskBounds(mask, width, height);
  if (!bounds) {
    return { error: "Draw a closed shape to fill it." };
  }
  const output = document.createElement("canvas");
  output.width = bounds.width;
  output.height = bounds.height;
  const ctx = output.getContext("2d");
  if (!ctx) {
    return { error: "Lasso fill could not write the fill." };
  }
  const rgb = parseRgb(color);
  const alpha = Math.round(Math.min(1, Math.max(0.05, opacity)) * 255);
  const image = ctx.createImageData(bounds.width, bounds.height);
  for (let row = 0; row < bounds.height; row += 1) {
    for (let column = 0; column < bounds.width; column += 1) {
      if (!mask[(bounds.y + row) * width + (bounds.x + column)]) {
        continue;
      }
      const offset = (row * bounds.width + column) * 4;
      image.data[offset] = rgb.red;
      image.data[offset + 1] = rgb.green;
      image.data[offset + 2] = rgb.blue;
      image.data[offset + 3] = alpha;
    }
  }
  ctx.putImageData(image, 0, 0);
  if (options?.kind === "linear" || options?.kind === "radial") {
    const start = parseRgb(color);
    const end = parseRgb(options.secondaryColor ?? color);
    const gradient =
      options.kind === "radial"
        ? ctx.createRadialGradient(bounds.width / 2, bounds.height / 2, 0, bounds.width / 2, bounds.height / 2, Math.max(bounds.width, bounds.height) / 2)
        : ctx.createLinearGradient(0, 0, bounds.width, bounds.height);
    gradient.addColorStop(0, `rgba(${start.red}, ${start.green}, ${start.blue}, ${alpha / 255})`);
    gradient.addColorStop(1, `rgba(${end.red}, ${end.green}, ${end.blue}, ${alpha / 255})`);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, bounds.width, bounds.height);
  }
  if (options?.kind === "fabric" && options.fabric) {
    const tiled = tileFabric(options.fabric, options.fabricWidth ?? width, options.fabricHeight ?? height, width, height);
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(tiled, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
  }
  const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, "image/png"));
  if (!blob) {
    return { error: "Lasso fill could not save the fill." };
  }
  return { blob, ...bounds };
}
