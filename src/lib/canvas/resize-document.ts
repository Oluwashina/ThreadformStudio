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
  if (next.guides) {
    next.guides = {
      ...next.guides,
      ruler: {
        x1: next.guides.ruler.x1 * scaleX,
        y1: next.guides.ruler.y1 * scaleY,
        x2: next.guides.ruler.x2 * scaleX,
        y2: next.guides.ruler.y2 * scaleY,
      },
      ellipse: {
        ...next.guides.ellipse,
        cx: next.guides.ellipse.cx * scaleX,
        cy: next.guides.ellipse.cy * scaleY,
        rx: next.guides.ellipse.rx * scaleX,
        ry: next.guides.ellipse.ry * scaleY,
      },
      curve: {
        x1: next.guides.curve.x1 * scaleX,
        y1: next.guides.curve.y1 * scaleY,
        cx: next.guides.curve.cx * scaleX,
        cy: next.guides.curve.cy * scaleY,
        x2: next.guides.curve.x2 * scaleX,
        y2: next.guides.curve.y2 * scaleY,
      },
    };
  }
  if (next.measurements) {
    next.measurements = {
      ...next.measurements,
      bust: next.measurements.bust * scaleY,
      waist: next.measurements.waist * scaleY,
      hip: next.measurements.hip * scaleY,
      hem: next.measurements.hem * scaleY,
    };
  }
  if (next.symmetry) {
    next.symmetry = {
      ...next.symmetry,
      originX: next.symmetry.originX * scaleX,
      originY: next.symmetry.originY * scaleY,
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
  if (next.perspective) {
    next.perspective = {
      ...next.perspective,
      horizonY: next.perspective.horizonY - cropY,
      vanishingPoints: next.perspective.vanishingPoints.map((point) => ({
        x: point.x - cropX,
        y: point.y - cropY,
      })),
    };
  }
  if (next.guides) {
    next.guides = {
      ...next.guides,
      ruler: {
        x1: next.guides.ruler.x1 - cropX,
        y1: next.guides.ruler.y1 - cropY,
        x2: next.guides.ruler.x2 - cropX,
        y2: next.guides.ruler.y2 - cropY,
      },
      ellipse: {
        ...next.guides.ellipse,
        cx: next.guides.ellipse.cx - cropX,
        cy: next.guides.ellipse.cy - cropY,
      },
      curve: {
        x1: next.guides.curve.x1 - cropX,
        y1: next.guides.curve.y1 - cropY,
        cx: next.guides.curve.cx - cropX,
        cy: next.guides.curve.cy - cropY,
        x2: next.guides.curve.x2 - cropX,
        y2: next.guides.curve.y2 - cropY,
      },
    };
  }
  if (next.measurements) {
    next.measurements = {
      ...next.measurements,
      bust: next.measurements.bust - cropY,
      waist: next.measurements.waist - cropY,
      hip: next.measurements.hip - cropY,
      hem: next.measurements.hem - cropY,
    };
  }
  if (next.symmetry) {
    next.symmetry = {
      ...next.symmetry,
      originX: next.symmetry.originX - cropX,
      originY: next.symmetry.originY - cropY,
    };
  }
  return next;
}
