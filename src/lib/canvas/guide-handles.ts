import type { DrawingGuides, StrokePoint } from "@/types/studio";

export type GuideHandle =
  | { kind: "ruler"; part: "start" | "end" | "body" }
  | { kind: "ellipse"; part: "center" | "rx" | "ry" }
  | { kind: "curve"; part: "start" | "control" | "end" }
  | { kind: "symmetry"; part: "origin" | "angle" };

function near(point: StrokePoint, x: number, y: number, threshold: number): boolean {
  return Math.hypot(point.x - x, point.y - y) <= threshold;
}

export function hitGuideHandle(
  point: StrokePoint,
  guides: DrawingGuides | undefined,
  threshold: number,
): GuideHandle | null {
  if (!guides || guides.kind === "off" || !guides.visible || guides.locked) {
    return null;
  }
  if (guides.kind === "ruler") {
    if (near(point, guides.ruler.x1, guides.ruler.y1, threshold)) {
      return { kind: "ruler", part: "start" };
    }
    if (near(point, guides.ruler.x2, guides.ruler.y2, threshold)) {
      return { kind: "ruler", part: "end" };
    }
    const dx = guides.ruler.x2 - guides.ruler.x1;
    const dy = guides.ruler.y2 - guides.ruler.y1;
    const length = dx * dx + dy * dy;
    const t = length < 0.001 ? 0 : Math.max(0, Math.min(1, ((point.x - guides.ruler.x1) * dx + (point.y - guides.ruler.y1) * dy) / length));
    const x = guides.ruler.x1 + dx * t;
    const y = guides.ruler.y1 + dy * t;
    if (Math.hypot(point.x - x, point.y - y) <= threshold) {
      return { kind: "ruler", part: "body" };
    }
  }
  if (guides.kind === "ellipse") {
    if (near(point, guides.ellipse.cx, guides.ellipse.cy, threshold)) {
      return { kind: "ellipse", part: "center" };
    }
    if (near(point, guides.ellipse.cx + guides.ellipse.rx, guides.ellipse.cy, threshold)) {
      return { kind: "ellipse", part: "rx" };
    }
    if (near(point, guides.ellipse.cx, guides.ellipse.cy + guides.ellipse.ry, threshold)) {
      return { kind: "ellipse", part: "ry" };
    }
  }
  if (guides.kind === "curve") {
    if (near(point, guides.curve.x1, guides.curve.y1, threshold)) {
      return { kind: "curve", part: "start" };
    }
    if (near(point, guides.curve.cx, guides.curve.cy, threshold)) {
      return { kind: "curve", part: "control" };
    }
    if (near(point, guides.curve.x2, guides.curve.y2, threshold)) {
      return { kind: "curve", part: "end" };
    }
  }
  return null;
}

export function moveGuideHandle(
  guides: DrawingGuides,
  handle: GuideHandle,
  point: StrokePoint,
  previous: StrokePoint,
): DrawingGuides {
  if (handle.kind === "ruler") {
    if (handle.part === "start") {
      return { ...guides, ruler: { ...guides.ruler, x1: point.x, y1: point.y } };
    }
    if (handle.part === "end") {
      return { ...guides, ruler: { ...guides.ruler, x2: point.x, y2: point.y } };
    }
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    return {
      ...guides,
      ruler: {
        x1: guides.ruler.x1 + dx,
        y1: guides.ruler.y1 + dy,
        x2: guides.ruler.x2 + dx,
        y2: guides.ruler.y2 + dy,
      },
    };
  }
  if (handle.kind === "ellipse") {
    if (handle.part === "center") {
      return { ...guides, ellipse: { ...guides.ellipse, cx: point.x, cy: point.y } };
    }
    if (handle.part === "rx") {
      return { ...guides, ellipse: { ...guides.ellipse, rx: Math.max(8, Math.abs(point.x - guides.ellipse.cx)) } };
    }
    return { ...guides, ellipse: { ...guides.ellipse, ry: Math.max(8, Math.abs(point.y - guides.ellipse.cy)) } };
  }
  if (handle.kind === "curve") {
    if (handle.part === "start") {
      return { ...guides, curve: { ...guides.curve, x1: point.x, y1: point.y } };
    }
    if (handle.part === "control") {
      return { ...guides, curve: { ...guides.curve, cx: point.x, cy: point.y } };
    }
    return { ...guides, curve: { ...guides.curve, x2: point.x, y2: point.y } };
  }
  return guides;
}
