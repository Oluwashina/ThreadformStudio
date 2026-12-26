import { recognizeQuickShape } from "@/lib/canvas/quick-shape";
import type { StrokeAssist, StrokePoint } from "@/types/studio";

export function applySteadyStroke(points: StrokePoint[], amount: number): StrokePoint[] {
  if (points.length === 0 || amount <= 0.02) {
    return points;
  }
  const lag = 0.12 + amount * 0.72;
  const next = [{ ...points[0] }];
  for (let index = 1; index < points.length; index += 1) {
    const previous = next[index - 1];
    const point = points[index];
    next.push({
      x: previous.x + (point.x - previous.x) * (1 - lag),
      y: previous.y + (point.y - previous.y) * (1 - lag),
      pressure: point.pressure,
    });
  }
  return next;
}

export function applyPredictiveStroke(points: StrokePoint[], amount: number): StrokePoint[] {
  if (points.length < 3 || amount <= 0.02) {
    return points;
  }
  const pull = 0.18 + amount * 0.5;
  let current = points.map((point) => ({ ...point }));
  const passes = 1 + Math.round(amount * 3);
  for (let pass = 0; pass < passes; pass += 1) {
    const next = [current[0]];
    for (let index = 1; index < current.length - 1; index += 1) {
      next.push({
        x: current[index].x * (1 - pull) + ((current[index - 1].x + current[index + 1].x) / 2) * pull,
        y: current[index].y * (1 - pull) + ((current[index - 1].y + current[index + 1].y) / 2) * pull,
        pressure: current[index].pressure,
      });
    }
    next.push(current[current.length - 1]);
    current = next;
  }

  if (amount >= 0.7) {
    const shape = recognizeQuickShape(current);
    if (shape?.kind === "line") {
      return [
        { x: shape.x1, y: shape.y1, pressure: current[0].pressure },
        { x: shape.x2, y: shape.y2, pressure: current[current.length - 1].pressure },
      ];
    }
  }

  return current;
}

export function applyStrokeAssist(
  points: StrokePoint[],
  assist: StrokeAssist,
  amount: number,
): StrokePoint[] {
  if (assist === "steady") {
    return applySteadyStroke(points, amount);
  }
  if (assist === "predictive") {
    return applyPredictiveStroke(points, amount);
  }
  return points;
}
