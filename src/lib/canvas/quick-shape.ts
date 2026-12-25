import type { StrokePoint } from "@/types/studio";

export type QuickShape =
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
  | { kind: "rect"; x: number; y: number; width: number; height: number }
  | { kind: "ellipse"; x: number; y: number; width: number; height: number };

function pathLength(points: StrokePoint[]): number {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    length += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
  }
  return length;
}

function distanceToSegment(point: StrokePoint, start: StrokePoint, end: StrokePoint): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.001) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }
  const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (length * length)));
  return Math.hypot(point.x - (start.x + dx * t), point.y - (start.y + dy * t));
}

function bounds(points: StrokePoint[]) {
  let minX = points[0].x;
  let minY = points[0].y;
  let maxX = points[0].x;
  let maxY = points[0].y;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

function ellipseError(points: StrokePoint[], box: ReturnType<typeof bounds>): number {
  const cx = box.minX + box.width / 2;
  const cy = box.minY + box.height / 2;
  const rx = Math.max(1, box.width / 2);
  const ry = Math.max(1, box.height / 2);
  let total = 0;
  for (const point of points) {
    const nx = (point.x - cx) / rx;
    const ny = (point.y - cy) / ry;
    total += Math.abs(Math.hypot(nx, ny) - 1);
  }
  return total / points.length;
}

function rectError(points: StrokePoint[], box: ReturnType<typeof bounds>): number {
  let total = 0;
  for (const point of points) {
    const dx = Math.min(Math.abs(point.x - box.minX), Math.abs(point.x - box.maxX));
    const dy = Math.min(Math.abs(point.y - box.minY), Math.abs(point.y - box.maxY));
    total += Math.min(dx, dy);
  }
  return total / points.length;
}

export function recognizeQuickShape(points: StrokePoint[]): QuickShape | null {
  if (points.length < 8) {
    return null;
  }

  const start = points[0];
  const end = points[points.length - 1];
  const length = pathLength(points);
  if (length < 28) {
    return null;
  }

  const chord = Math.hypot(end.x - start.x, end.y - start.y);
  const closed = Math.hypot(end.x - start.x, end.y - start.y) < Math.max(22, length * 0.2);
  const box = bounds(points);

  if (!closed && chord > 24) {
    let maxDeviation = 0;
    for (const point of points) {
      maxDeviation = Math.max(maxDeviation, distanceToSegment(point, start, end));
    }
    if (maxDeviation < Math.max(8, chord * 0.08)) {
      return { kind: "line", x1: start.x, y1: start.y, x2: end.x, y2: end.y };
    }
  }

  if (!closed || box.width < 18 || box.height < 18) {
    return null;
  }

  const ellipse = ellipseError(points, box);
  const rect = rectError(points, box);
  if (ellipse < 0.22 && ellipse <= rect / Math.max(8, Math.min(box.width, box.height) * 0.12)) {
    return { kind: "ellipse", x: box.minX, y: box.minY, width: box.width, height: box.height };
  }
  if (rect < Math.max(7, Math.min(box.width, box.height) * 0.1)) {
    return { kind: "rect", x: box.minX, y: box.minY, width: box.width, height: box.height };
  }
  if (ellipse < 0.28) {
    return { kind: "ellipse", x: box.minX, y: box.minY, width: box.width, height: box.height };
  }

  return null;
}
