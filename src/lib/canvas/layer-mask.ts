import { applyLayerAdjustments } from "@/lib/canvas/adjustments";
import { resolveBrush } from "@/lib/canvas/brushes";
import { applyMaskToCanvas } from "@/lib/canvas/layer-masks";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import { useEditorStore } from "@/stores/editor-store";
import type { AssetRecord, CustomBrush, Layer, ShapeObject, TextObject } from "@/types/studio";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawText(ctx: CanvasRenderingContext2D, object: TextObject): void {
  ctx.save();
  ctx.globalAlpha = object.opacity;
  ctx.fillStyle = object.color;
  ctx.font = `${object.fontSize}px ${object.fontFamily}`;
  ctx.textAlign = object.align;
  ctx.textBaseline = "top";
  ctx.translate(object.x + object.width / 2, object.y + object.height / 2);
  ctx.rotate(((object.rotation ?? 0) * Math.PI) / 180);
  const anchor = object.align === "center" ? 0 : object.align === "right" ? object.width / 2 : -object.width / 2;
  const lines = object.text.split("\n");
  lines.forEach((line, index) => {
    ctx.fillText(line, anchor, -object.height / 2 + index * object.fontSize * 1.2, object.width);
  });
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, object: ShapeObject): void {
  ctx.save();
  ctx.strokeStyle = object.color;
  ctx.lineWidth = object.strokeWidth;
  ctx.globalAlpha = object.opacity;
  ctx.globalCompositeOperation = object.alphaLocked ? "source-atop" : "source-over";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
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

export async function renderLayerMask(
  layer: Layer,
  assets: Record<string, AssetRecord>,
  width: number,
  height: number,
  customBrushes: CustomBrush[] = useEditorStore.getState().customBrushes,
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
        resolveBrush(object.brush, customBrushes).id,
        Boolean(object.alphaLocked),
        customBrushes,
        object.settings,
      );
      continue;
    }

    if (object.type === "shape") {
      drawShape(ctx, object);
      continue;
    }

    if (object.type === "text") {
      drawText(ctx, object);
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
    if (object.blendMode && object.blendMode !== "normal") {
      ctx.globalCompositeOperation = object.blendMode;
    }
    ctx.translate(object.x + object.width / 2, object.y + object.height / 2);
    ctx.rotate((object.rotation * Math.PI) / 180);
    ctx.drawImage(image, -object.width / 2, -object.height / 2, object.width, object.height);
    ctx.restore();
  }

  ctx.restore();
  applyLayerAdjustments(canvas, layer.adjustments);
  if (layer.maskEnabled && layer.maskAssetId) {
    await applyMaskToCanvas(canvas, assets[layer.maskAssetId]?.src);
  }
  return canvas;
}

export async function maskBlobToLayer(
  blob: Blob,
  layer: Layer,
  assets: Record<string, AssetRecord>,
  documentWidth: number,
  documentHeight: number,
  x: number,
  y: number,
  width: number,
  height: number,
): Promise<Blob | null> {
  const mask = await renderLayerMask({ ...layer, opacity: 1 }, assets, documentWidth, documentHeight);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  const src = URL.createObjectURL(blob);
  const image = await loadImage(src);
  URL.revokeObjectURL(src);
  if (!image) {
    return null;
  }
  ctx.drawImage(image, 0, 0, width, height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, x, y, width, height, 0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
