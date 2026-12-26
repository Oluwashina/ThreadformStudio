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

function sampleNeighborhood(
  source: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
): ImageData | null {
  const size = Math.max(2, Math.ceil(radius * 2));
  const sample = document.createElement("canvas");
  sample.width = size;
  sample.height = size;
  const sampleContext = sample.getContext("2d");
  if (!sampleContext) {
    return null;
  }
  sampleContext.drawImage(source, x - radius, y - radius, size, size, 0, 0, size, size);
  return sampleContext.getImageData(0, 0, size, size);
}

export function blurAlongStroke(
  canvas: HTMLCanvasElement,
  points: StrokePoint[],
  radius: number,
  strength: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || points.length === 0) {
    return;
  }
  const amount = Math.min(0.9, Math.max(0.18, strength));
  for (const point of points) {
    const sample = document.createElement("canvas");
    const size = Math.max(2, Math.ceil(radius * 2));
    sample.width = size;
    sample.height = size;
    const sampleContext = sample.getContext("2d");
    if (!sampleContext) {
      continue;
    }
    sampleContext.filter = `blur(${Math.max(1.5, radius * 0.28)}px)`;
    sampleContext.drawImage(canvas, point.x - radius, point.y - radius, size, size, 0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = amount;
    ctx.drawImage(sample, point.x - radius, point.y - radius);
    ctx.restore();
  }
}

export function sharpenAlongStroke(
  canvas: HTMLCanvasElement,
  points: StrokePoint[],
  radius: number,
  strength: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || points.length === 0) {
    return;
  }
  const amount = Math.min(1.4, Math.max(0.25, strength));
  for (const point of points) {
    const original = sampleNeighborhood(canvas, point.x, point.y, radius);
    if (!original) {
      continue;
    }
    const blurredCanvas = document.createElement("canvas");
    blurredCanvas.width = original.width;
    blurredCanvas.height = original.height;
    const blurredContext = blurredCanvas.getContext("2d");
    if (!blurredContext) {
      continue;
    }
    blurredContext.putImageData(original, 0, 0);
    const blurred = sampleNeighborhood(blurredCanvas, radius, radius, radius);
    if (!blurred) {
      continue;
    }
    const next = ctx.createImageData(original.width, original.height);
    for (let index = 0; index < original.data.length; index += 4) {
      for (let channel = 0; channel < 3; channel += 1) {
        const value = original.data[index + channel] + (original.data[index + channel] - blurred.data[index + channel]) * amount;
        next.data[index + channel] = Math.max(0, Math.min(255, value));
      }
      next.data[index + 3] = original.data[index + 3];
    }
    const stamp = document.createElement("canvas");
    stamp.width = original.width;
    stamp.height = original.height;
    stamp.getContext("2d")?.putImageData(next, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(stamp, point.x - radius, point.y - radius);
    ctx.restore();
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
