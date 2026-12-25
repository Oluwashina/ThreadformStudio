import { brushForTool } from "@/lib/canvas/brushes";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import type { AssetRecord, Layer, ShapeObject } from "@/types/studio";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawShape(ctx: CanvasRenderingContext2D, object: ShapeObject): void {
  ctx.save();
  ctx.strokeStyle = object.color;
  ctx.lineWidth = object.strokeWidth;
  ctx.globalAlpha = object.opacity;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (object.shape === "rect") {
    ctx.rect(object.x, object.y, object.width, object.height);
  } else if (object.shape === "ellipse") {
    ctx.ellipse(
      object.x + object.width / 2,
      object.y + object.height / 2,
      Math.abs(object.width) / 2,
      Math.abs(object.height) / 2,
      0,
      0,
      Math.PI * 2,
    );
  } else {
    ctx.moveTo(object.x, object.y);
    ctx.lineTo(object.x + object.width, object.y + object.height);
  }
  ctx.stroke();
  ctx.restore();
}

export async function renderLayerMask(
  layer: Layer,
  assets: Record<string, AssetRecord>,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }

  ctx.save();
  ctx.globalAlpha = layer.opacity;

  for (const object of layer.objects) {
    if (object.type === "stroke") {
      drawVariableStroke(
        ctx,
        object.points,
        object.strokeWidth,
        object.tool === "eraser" ? "#000000" : object.color,
        object.tool === "eraser" ? 1 : object.opacity,
        object.tool === "eraser" ? "destination-out" : "source-over",
        brushForTool(object.tool),
      );
      continue;
    }

    if (object.type === "shape") {
      drawShape(ctx, object);
      continue;
    }

    const src = assets[object.assetId]?.src;
    if (!src) {
      continue;
    }
    const image = await loadImage(src);
    if (!image) {
      continue;
    }
    ctx.save();
    ctx.globalAlpha = object.opacity;
    ctx.translate(object.x + object.width / 2, object.y + object.height / 2);
    ctx.rotate((object.rotation * Math.PI) / 180);
    ctx.drawImage(image, -object.width / 2, -object.height / 2, object.width, object.height);
    ctx.restore();
  }

  ctx.restore();
  return canvas;
}
