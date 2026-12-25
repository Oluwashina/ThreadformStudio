import type { StrokePoint } from "@/types/studio";

function stamp(
  source: HTMLCanvasElement,
  target: CanvasRenderingContext2D,
  from: StrokePoint,
  to: StrokePoint,
  radius: number,
  strength: number,
): void {
  const size = Math.max(2, Math.ceil(radius * 2));
  const sample = document.createElement("canvas");
  sample.width = size;
  sample.height = size;
  const sampleContext = sample.getContext("2d");
  if (!sampleContext) {
    return;
  }

  sampleContext.drawImage(source, from.x - radius, from.y - radius, size, size, 0, 0, size, size);
  target.save();
  target.beginPath();
  target.arc(to.x, to.y, radius, 0, Math.PI * 2);
  target.clip();
  target.globalAlpha = strength;
  target.drawImage(sample, to.x - radius, to.y - radius);
  target.restore();
}

export function smudgeAlongStroke(
  canvas: HTMLCanvasElement,
  points: StrokePoint[],
  radius: number,
  strength: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || points.length === 0) {
    return;
  }

  const pull = Math.min(0.92, Math.max(0.12, strength));
  let previous = points[0];
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
    const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius * 0.35)));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const current = {
        x: previous.x + (point.x - previous.x) * t,
        y: previous.y + (point.y - previous.y) * t,
        pressure: point.pressure,
      };
      const from = {
        x: current.x - (point.x - previous.x) * 0.65,
        y: current.y - (point.y - previous.y) * 0.65,
        pressure: current.pressure,
      };
      stamp(canvas, ctx, from, current, radius * (0.55 + current.pressure * 0.45), pull);
    }
    previous = point;
  }
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function clipCanvasToMask(canvas: HTMLCanvasElement, mask: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
}
