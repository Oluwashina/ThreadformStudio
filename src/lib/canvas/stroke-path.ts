import { BRUSHES, type BrushStyle } from "@/lib/canvas/brushes";
import { pressureWidth } from "@/lib/canvas/geometry";
import type { BrushId, StrokePoint } from "@/types/studio";

export function smoothStroke(
  points: StrokePoint[],
  streamline: number,
  pressureSmoothing: number,
): StrokePoint[] {
  if (points.length === 0) {
    return [];
  }

  let current = points.map((point) => ({ ...point }));
  const lineAmount = Math.min(1, Math.max(0, streamline));
  const pressureAmount = Math.min(1, Math.max(0, pressureSmoothing));

  if (current.length >= 3 && lineAmount > 0.02) {
    const iterations = 1 + Math.round(lineAmount * 3);
    const pull = 0.14 + lineAmount * 0.48;
    for (let pass = 0; pass < iterations; pass += 1) {
      const next = [current[0]];
      for (let index = 1; index < current.length - 1; index += 1) {
        const previous = current[index - 1];
        const point = current[index];
        const following = current[index + 1];
        next.push({
          x: point.x * (1 - pull) + ((previous.x + following.x) / 2) * pull,
          y: point.y * (1 - pull) + ((previous.y + following.y) / 2) * pull,
          pressure: point.pressure,
        });
      }
      next.push(current[current.length - 1]);
      current = next;
    }
  }

  if (current.length >= 3 && pressureAmount > 0.02) {
    const pull = pressureAmount * 0.72;
    const next = current.map((point) => ({ ...point }));
    for (let index = 1; index < current.length - 1; index += 1) {
      next[index].pressure =
        current[index].pressure * (1 - pull) +
        ((current[index - 1].pressure + current[index + 1].pressure) / 2) * pull;
    }
    current = next;
  }

  const lastRaw = points[points.length - 1];
  const last = current[current.length - 1];
  if (Math.hypot(last.x - lastRaw.x, last.y - lastRaw.y) > 0.35) {
    current.push({ ...lastRaw });
  }

  return current;
}

function brushPressure(pressure: number, style: BrushStyle): number {
  const clamped = Math.min(1, Math.max(0, pressure));
  return style.pressureFloor + clamped * (1 - style.pressureFloor);
}

function paintRibbon(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  baseWidth: number,
  color: string,
  style: BrushStyle,
): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = style.id === "marker" ? "butt" : "round";
  ctx.lineJoin = "round";

  if (points.length === 1) {
    const radius = pressureWidth(baseWidth, brushPressure(points[0].pressure, style)) / 2;
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, radius, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    ctx.lineWidth = Math.max(
      pressureWidth(baseWidth, brushPressure(start.pressure, style)),
      pressureWidth(baseWidth, brushPressure(end.pressure, style)),
    );
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }

  if (style.grain) {
    ctx.fillStyle = color;
    for (let index = 0; index < points.length; index += 2) {
      const point = points[index];
      const radius = pressureWidth(baseWidth, brushPressure(point.pressure, style)) / 2;
      for (let speck = 0; speck < 3; speck += 1) {
        const angle = (index * 1.7 + speck * 2.1) % (Math.PI * 2);
        const distance = radius * (0.25 + ((index + speck) % 5) * 0.12);
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(point.x + Math.cos(angle) * distance, point.y + Math.sin(angle) * distance, Math.max(0.4, radius * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawVariableStroke(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  baseWidth: number,
  color: string,
  opacity: number,
  composite: GlobalCompositeOperation = "source-over",
  brush: BrushId = "marker",
  alphaLocked = false,
): void {
  if (points.length === 0) {
    return;
  }

  const style = BRUSHES[brush] ?? BRUSHES.marker;
  const width = Math.max(1, baseWidth * style.widthScale);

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

  const pad = Math.ceil(width + style.blur + 4);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(maxX - minX + pad * 2));
  canvas.height = Math.max(1, Math.ceil(maxY - minY + pad * 2));
  const ribbon = canvas.getContext("2d");
  if (!ribbon) {
    return;
  }

  ribbon.translate(-minX + pad, -minY + pad);
  paintRibbon(ribbon, points, width, color, style);

  ctx.save();
  ctx.globalCompositeOperation = alphaLocked && composite === "source-over" ? "source-atop" : composite;
  ctx.globalAlpha = opacity * style.opacityScale;
  if (style.blur > 0) {
    ctx.filter = `blur(${style.blur}px)`;
  }
  ctx.drawImage(canvas, minX - pad, minY - pad);
  ctx.restore();
}

export function konvaRawContext(context: { _context?: CanvasRenderingContext2D }): CanvasRenderingContext2D | null {
  return context._context ?? null;
}
