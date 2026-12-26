import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { StrokePoint } from "@/types/studio";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export function createWhiteMask(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  return canvas;
}

export function maskToAlphaCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }
  ctx.drawImage(source, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  for (let index = 0; index < image.data.length; index += 4) {
    const luminance = (image.data[index] + image.data[index + 1] + image.data[index + 2]) / 3;
    image.data[index] = 255;
    image.data[index + 1] = 255;
    image.data[index + 2] = 255;
    image.data[index + 3] = Math.round((image.data[index + 3] / 255) * luminance);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export async function loadLayerMaskCanvas(
  src: string | undefined,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const canvas = createWhiteMask(width, height);
  if (!src) {
    return canvas;
  }
  const image = await loadImage(src);
  if (image) {
    return maskToAlphaCanvas(image, width, height);
  }
  return canvas;
}

export function paintMaskStroke(
  canvas: HTMLCanvasElement,
  points: StrokePoint[],
  radius: number,
  reveal: boolean,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || points.length === 0) {
    return;
  }
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2, radius * 2);
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";
  ctx.globalCompositeOperation = reveal ? "source-over" : "destination-out";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    ctx.lineTo(points[index].x, points[index].y);
  }
  if (points.length === 1) {
    ctx.arc(points[0].x, points[0].y, radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.stroke();
  }
  ctx.restore();
}

export async function saveMaskCanvas(canvas: HTMLCanvasElement, name: string) {
  const store = useEditorStore.getState();
  if (!store.project) {
    throw new Error("Open a project first.");
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Unable to save the layer mask.");
  }
  const asset = await getPersistence().saveAsset(
    {
      id: createId(),
      projectId: store.project.id,
      name,
      mimeType: "image/png",
      width: canvas.width,
      height: canvas.height,
      src: "",
      createdAt: nowIso(),
    },
    blob,
  );
  store.upsertAsset(asset);
  return asset;
}

export async function applyMaskToCanvas(
  canvas: HTMLCanvasElement,
  maskSrc: string | undefined,
): Promise<void> {
  if (!maskSrc) {
    return;
  }
  const mask = await loadLayerMaskCanvas(maskSrc, canvas.width, canvas.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
}
