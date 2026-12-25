import { brushForTool } from "@/lib/canvas/brushes";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import { normalizeHex } from "@/lib/color";
import type { CanvasDocument, Layer, ShapeObject, StrokeObject } from "@/types/studio";

const GAP_CLOSE = 3;
const LEAK_RATIO = 0.86;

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

function strokeShape(ctx: CanvasRenderingContext2D, object: ShapeObject): void {
  ctx.save();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = object.strokeWidth + GAP_CLOSE;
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

function drawBoundaries(ctx: CanvasRenderingContext2D, documentState: CanvasDocument): void {
  for (const layer of documentState.layers) {
    if (!isBoundaryLayer(layer)) {
      continue;
    }
    for (const object of layer.objects) {
      if (object.type === "stroke" && object.tool !== "eraser") {
        const widened: StrokeObject = {
          ...object,
          strokeWidth: object.strokeWidth + GAP_CLOSE,
        };
        drawVariableStroke(ctx, widened.points, widened.strokeWidth, "#000000", 1, "source-over", brushForTool(object.tool));
      } else if (object.type === "shape") {
        strokeShape(ctx, object);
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
): { filled: Uint8Array; count: number; minX: number; minY: number; maxX: number; maxY: number } {
  const filled = new Uint8Array(width * height);
  const stack = [startY * width + startX];
  let count = 0;
  let minX = startX;
  let minY = startY;
  let maxX = startX;
  let maxY = startY;

  while (stack.length > 0) {
    const index = stack.pop();
    if (index === undefined || filled[index]) {
      continue;
    }
    const x = index % width;
    const y = (index - x) / width;
    if (alpha[index * 4 + 3] >= 40) {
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

export async function colorDropFill(
  documentState: CanvasDocument,
  x: number,
  y: number,
  color: string,
  opacity: number,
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

  drawBoundaries(maskContext, documentState);
  const maskData = maskContext.getImageData(0, 0, width, height).data;
  const startX = Math.round(x);
  const startY = Math.round(y);
  const open = findOpenPixel(maskData, width, height, startX, startY);
  if (!open) {
    return { error: "Tap inside a closed outline to fill it." };
  }

  const region = floodMask(maskData, width, height, open.x, open.y);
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

  const hex = normalizeHex(color) ?? "#1c1917";
  const red = Number.parseInt(hex.slice(1, 3), 16);
  const green = Number.parseInt(hex.slice(3, 5), 16);
  const blue = Number.parseInt(hex.slice(5, 7), 16);
  const alpha = Math.round(Math.min(1, Math.max(0.05, opacity)) * 255);
  const image = outputContext.createImageData(cropWidth, cropHeight);

  for (let row = region.minY; row <= region.maxY; row += 1) {
    for (let column = region.minX; column <= region.maxX; column += 1) {
      if (!region.filled[row * width + column]) {
        continue;
      }
      const offset = ((row - region.minY) * cropWidth + (column - region.minX)) * 4;
      image.data[offset] = red;
      image.data[offset + 1] = green;
      image.data[offset + 2] = blue;
      image.data[offset + 3] = alpha;
    }
  }

  outputContext.putImageData(image, 0, 0);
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
