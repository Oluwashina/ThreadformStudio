import { cloneDocument } from "@/lib/canvas/defaults";
import type { CanvasDocument, CanvasObject } from "@/types/studio";

function scaleObject(object: CanvasObject, scaleX: number, scaleY: number, offsetX: number, offsetY: number): CanvasObject {
  if (object.type === "stroke") {
    return {
      ...object,
      strokeWidth: object.strokeWidth * ((scaleX + scaleY) / 2),
      points: object.points.map((point) => ({
        ...point,
        x: point.x * scaleX + offsetX,
        y: point.y * scaleY + offsetY,
      })),
    };
  }
  if (object.type === "shape" || object.type === "image" || object.type === "text") {
    return {
      ...object,
      x: object.x * scaleX + offsetX,
      y: object.y * scaleY + offsetY,
      width: object.width * scaleX,
      height: object.height * scaleY,
      ...(object.type === "text" ? { fontSize: object.fontSize * ((scaleX + scaleY) / 2) } : {}),
      ...(object.type === "shape" ? { strokeWidth: object.strokeWidth * ((scaleX + scaleY) / 2) } : {}),
    };
  }
  return object;
}

export function resizeDocument(
  documentState: CanvasDocument,
  width: number,
  height: number,
  dpi = documentState.dpi,
): CanvasDocument {
  const next = cloneDocument(documentState);
  const scaleX = width / documentState.width;
  const scaleY = height / documentState.height;
  next.width = Math.max(64, Math.round(width));
  next.height = Math.max(64, Math.round(height));
  next.dpi = Math.max(36, Math.round(dpi));
  next.layers = next.layers.map((layer) => ({
    ...layer,
    objects: layer.objects.map((object) => scaleObject(object, scaleX, scaleY, 0, 0)),
  }));
  if (next.perspective) {
    next.perspective = {
      ...next.perspective,
      horizonY: next.perspective.horizonY * scaleY,
      vanishingPoints: next.perspective.vanishingPoints.map((point) => ({
        x: point.x * scaleX,
        y: point.y * scaleY,
      })),
    };
  }
  return next;
}

export function cropDocument(
  documentState: CanvasDocument,
  x: number,
  y: number,
  width: number,
  height: number,
): CanvasDocument {
  const next = cloneDocument(documentState);
  const cropX = Math.max(0, Math.round(x));
  const cropY = Math.max(0, Math.round(y));
  next.width = Math.max(64, Math.round(width));
  next.height = Math.max(64, Math.round(height));
  next.layers = next.layers.map((layer) => ({
    ...layer,
    objects: layer.objects.map((object) => scaleObject(object, 1, 1, -cropX, -cropY)),
  }));
  return next;
}
