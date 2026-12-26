import type { DrawingGuides, GuideKind, StrokePoint } from "@/types/studio";

export function defaultGuides(width: number, height: number): DrawingGuides {
  return {
    kind: "off",
    snap: true,
    visible: true,
    locked: false,
    ruler: { x1: width * 0.18, y1: height * 0.22, x2: width * 0.82, y2: height * 0.22 },
    ellipse: { cx: width / 2, cy: height * 0.38, rx: width * 0.18, ry: height * 0.12, rotation: 0 },
    curve: {
      x1: width * 0.2,
      y1: height * 0.55,
      cx: width * 0.5,
      cy: height * 0.42,
      x2: width * 0.8,
      y2: height * 0.55,
    },
  };
}

export function normalizeGuides(guides: DrawingGuides | undefined, width: number, height: number): DrawingGuides {
  const fallback = defaultGuides(width, height);
  if (!guides) {
    return fallback;
  }
  return {
    ...fallback,
    ...guides,
    ruler: { ...fallback.ruler, ...guides.ruler },
    ellipse: { ...fallback.ellipse, ...guides.ellipse },
    curve: { ...fallback.curve, ...guides.curve },
  };
}

function projectToSegment(
  point: StrokePoint,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { x: number; y: number; distance: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = dx * dx + dy * dy;
  const t = length < 0.001 ? 0 : Math.max(0, Math.min(1, ((point.x - x1) * dx + (point.y - y1) * dy) / length));
  const x = x1 + dx * t;
  const y = y1 + dy * t;
  return { x, y, distance: Math.hypot(point.x - x, point.y - y) };
}

function quadraticPoint(
  t: number,
  curve: DrawingGuides["curve"],
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x: mt * mt * curve.x1 + 2 * mt * t * curve.cx + t * t * curve.x2,
    y: mt * mt * curve.y1 + 2 * mt * t * curve.cy + t * t * curve.y2,
  };
}

function nearestOnEllipse(point: StrokePoint, ellipse: DrawingGuides["ellipse"]): { x: number; y: number; distance: number } {
  const radians = (ellipse.rotation * Math.PI) / 180;
  const cos = Math.cos(-radians);
  const sin = Math.sin(-radians);
  const localX = (point.x - ellipse.cx) * cos - (point.y - ellipse.cy) * sin;
  const localY = (point.x - ellipse.cx) * sin + (point.y - ellipse.cy) * cos;
  const angle = Math.atan2(localY / Math.max(1, ellipse.ry), localX / Math.max(1, ellipse.rx));
  const nx = Math.cos(angle) * ellipse.rx;
  const ny = Math.sin(angle) * ellipse.ry;
  const worldCos = Math.cos(radians);
  const worldSin = Math.sin(radians);
  const x = ellipse.cx + nx * worldCos - ny * worldSin;
  const y = ellipse.cy + nx * worldSin + ny * worldCos;
  return { x, y, distance: Math.hypot(point.x - x, point.y - y) };
}

export function snapPointToGuides(point: StrokePoint, guides: DrawingGuides | undefined, threshold = 18): StrokePoint {
  if (!guides || guides.kind === "off" || !guides.snap) {
    return point;
  }

  if (guides.kind === "ruler") {
    const hit = projectToSegment(point, guides.ruler.x1, guides.ruler.y1, guides.ruler.x2, guides.ruler.y2);
    return hit.distance <= threshold ? { ...point, x: hit.x, y: hit.y } : point;
  }

  if (guides.kind === "ellipse") {
    const hit = nearestOnEllipse(point, guides.ellipse);
    return hit.distance <= threshold ? { ...point, x: hit.x, y: hit.y } : point;
  }

  let best = { x: point.x, y: point.y, distance: Number.POSITIVE_INFINITY };
  for (let step = 0; step <= 32; step += 1) {
    const sample = quadraticPoint(step / 32, guides.curve);
    const distance = Math.hypot(point.x - sample.x, point.y - sample.y);
    if (distance < best.distance) {
      best = { ...sample, distance };
    }
  }
  return best.distance <= threshold ? { ...point, x: best.x, y: best.y } : point;
}

export function snapStrokeToGuides(points: StrokePoint[], guides: DrawingGuides | undefined): StrokePoint[] {
  return points.map((point) => snapPointToGuides(point, guides));
}

export function setGuideKind(guides: DrawingGuides, kind: GuideKind): DrawingGuides {
  return { ...guides, kind, visible: kind !== "off" };
}
