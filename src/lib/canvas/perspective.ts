import type { PerspectiveGuide, PerspectiveMode, StrokePoint } from "@/types/studio";

export function defaultPerspective(width: number, height: number): PerspectiveGuide {
  return {
    mode: "off",
    vanishingPoints: defaultVanishingPoints("2", width, height),
    horizonY: Math.round(height * 0.42),
    snap: true,
    density: 12,
    locked: false,
    visible: true,
  };
}

export function defaultVanishingPoints(
  mode: Exclude<PerspectiveMode, "off">,
  width: number,
  height: number,
): { x: number; y: number }[] {
  const horizonY = Math.round(height * 0.42);
  if (mode === "1") {
    return [{ x: width / 2, y: horizonY }];
  }
  if (mode === "2") {
    return [
      { x: Math.round(width * 0.04), y: horizonY },
      { x: Math.round(width * 0.96), y: horizonY },
    ];
  }
  return [
    { x: Math.round(width * 0.04), y: horizonY },
    { x: Math.round(width * 0.96), y: horizonY },
    { x: Math.round(width / 2), y: Math.round(height * 0.94) },
  ];
}

export function normalizePerspective(
  guide: PerspectiveGuide | undefined,
  width: number,
  height: number,
): PerspectiveGuide {
  const fallback = defaultPerspective(width, height);
  if (!guide) {
    return fallback;
  }
  const mode = guide.mode === "1" || guide.mode === "2" || guide.mode === "3" ? guide.mode : "off";
  const expected = mode === "off" ? guide.vanishingPoints.length : Number(mode);
  const vanishingPoints =
    guide.vanishingPoints?.length === expected && expected > 0
      ? guide.vanishingPoints
      : mode === "off"
        ? guide.vanishingPoints?.length
          ? guide.vanishingPoints
          : fallback.vanishingPoints
        : defaultVanishingPoints(mode, width, height);

  return {
    mode,
    vanishingPoints,
    horizonY: Number.isFinite(guide.horizonY) ? guide.horizonY : fallback.horizonY,
    snap: guide.snap !== false,
    density: Math.min(24, Math.max(6, Math.round(guide.density || fallback.density))),
    locked: Boolean(guide.locked),
    visible: guide.visible !== false,
  };
}

export function perspectiveRays(
  guide: PerspectiveGuide,
  width: number,
  height: number,
): number[][] {
  if (guide.mode === "off" || !guide.visible) {
    return [];
  }

  const rays: number[][] = [];
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];

  for (const vp of guide.vanishingPoints) {
    const angles = corners.map((corner) => Math.atan2(corner.y - vp.y, corner.x - vp.x));
    let min = Math.min(...angles);
    let max = Math.max(...angles);
    if (max - min > Math.PI) {
      const shifted = angles.map((angle) => (angle < 0 ? angle + Math.PI * 2 : angle));
      min = Math.min(...shifted);
      max = Math.max(...shifted);
    }
    for (let index = 0; index <= guide.density; index += 1) {
      const angle = min + ((max - min) * index) / guide.density;
      const reach = Math.hypot(width, height) * 2.4;
      rays.push([vp.x, vp.y, vp.x + Math.cos(angle) * reach, vp.y + Math.sin(angle) * reach]);
    }
  }

  return rays;
}

export function horizonLine(guide: PerspectiveGuide, width: number): number[] | null {
  if (guide.mode === "off" || !guide.visible) {
    return null;
  }
  return [0, guide.horizonY, width, guide.horizonY];
}

function projectOntoLine(
  point: StrokePoint,
  origin: { x: number; y: number },
  target: { x: number; y: number },
): StrokePoint {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = dx * dx + dy * dy;
  if (length < 0.0001) {
    return point;
  }
  const t = ((point.x - origin.x) * dx + (point.y - origin.y) * dy) / length;
  return {
    ...point,
    x: origin.x + dx * t,
    y: origin.y + dy * t,
  };
}

function alignment(from: StrokePoint, to: { x: number; y: number }, dirX: number, dirY: number): number {
  const vx = to.x - from.x;
  const vy = to.y - from.y;
  const mag = Math.hypot(vx, vy) * Math.hypot(dirX, dirY);
  if (mag < 0.001) {
    return 0;
  }
  return Math.abs((vx * dirX + vy * dirY) / mag);
}

export function snapStrokeToPerspective(
  points: StrokePoint[],
  guide: PerspectiveGuide | undefined,
): StrokePoint[] {
  if (!guide || guide.mode === "off" || !guide.snap || points.length < 2) {
    return points;
  }

  const start = points[0];
  const end = points[points.length - 1];
  const dirX = end.x - start.x;
  const dirY = end.y - start.y;
  if (Math.hypot(dirX, dirY) < 4) {
    return points;
  }

  const candidates: { x: number; y: number; score: number }[] = guide.vanishingPoints.map((vp) => ({
    ...vp,
    score: alignment(start, vp, dirX, dirY),
  }));

  if (guide.mode === "1" || guide.mode === "2") {
    candidates.push({
      x: start.x + dirX,
      y: start.y,
      score: alignment(start, { x: start.x + 100, y: start.y }, dirX, dirY),
    });
  }
  if (guide.mode === "1" || guide.mode === "2" || guide.mode === "3") {
    candidates.push({
      x: start.x,
      y: start.y + dirY,
      score: alignment(start, { x: start.x, y: start.y + 100 }, dirX, dirY),
    });
  }

  const best = candidates.sort((a, b) => b.score - a.score)[0];
  if (!best || best.score < 0.9) {
    return points;
  }

  return points.map((point, index) => (index === 0 ? point : projectOntoLine(point, start, best)));
}

export function snapLineToPerspective(
  start: StrokePoint,
  end: StrokePoint,
  guide: PerspectiveGuide | undefined,
): [StrokePoint, StrokePoint] {
  const snapped = snapStrokeToPerspective([start, end], guide);
  return [snapped[0], snapped[snapped.length - 1]];
}

export function nearestVanishingPoint(
  guide: PerspectiveGuide,
  x: number,
  y: number,
  radius: number,
): number {
  let found = -1;
  let best = radius;
  guide.vanishingPoints.forEach((point, index) => {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance <= best) {
      best = distance;
      found = index;
    }
  });
  return found;
}
