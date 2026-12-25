import type { StrokePoint } from "@/types/studio";

export function distance(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function flattenStrokePoints(points: StrokePoint[]): number[] {
  const flat: number[] = [];
  for (const point of points) {
    flat.push(point.x, point.y);
  }
  return flat;
}

export function averagePressure(points: StrokePoint[]): number {
  if (points.length === 0) {
    return 1;
  }

  const total = points.reduce((sum, point) => sum + point.pressure, 0);
  return total / points.length;
}

export function pressureWidth(baseWidth: number, pressure: number): number {
  const clamped = Math.min(1, Math.max(0.08, pressure || 0.5));
  return Math.max(0.6, baseWidth * (0.35 + clamped * 0.9));
}

export function fitRect(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  const scale = Math.min(maxWidth / sourceWidth, maxHeight / sourceHeight, 1);
  return {
    width: Math.round(sourceWidth * scale),
    height: Math.round(sourceHeight * scale),
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
