import { resolveBrush, type BrushStyle } from "@/lib/canvas/brushes";
import { pressureWidth } from "@/lib/canvas/geometry";
import type { BrushSettings, CustomBrush, StrokePoint } from "@/types/studio";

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
  ctx.lineCap = style.tip === "flat" || style.id === "marker" ? "butt" : "round";
  ctx.lineJoin = "round";

  const stampTip = (point: StrokePoint, angle: number) => {
    const width = pressureWidth(baseWidth, brushPressure(point.pressure, style));
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle);
    if (style.tip === "air") {
      const radius = width / 2;
      for (let ring = 4; ring >= 1; ring -= 1) {
        ctx.globalAlpha = 0.08 + (5 - ring) * 0.05;
        ctx.beginPath();
        ctx.arc(0, 0, radius * (ring / 4), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style.tip === "chisel") {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-width / 2, -width / 7, width, Math.max(1.2, width / 3.4));
    } else if (style.tip === "flat") {
      ctx.fillRect(-width / 2, -width / 5, width, Math.max(1.4, width / 2.4));
    } else if (style.tip === "square") {
      ctx.fillRect(-width / 2, -width / 2, width, width);
    } else if (style.tip === "hair") {
      const strands = style.id === "flow-hair" ? 5 : 8;
      const spread = width * (style.id === "flow-hair" ? 0.62 : 0.78);
      const strandWidth = Math.max(0.55, width * (style.id === "flow-hair" ? 0.07 : 0.09));
      ctx.lineCap = "round";
      ctx.lineWidth = strandWidth;
      for (let strand = 0; strand < strands; strand += 1) {
        const offset = (strand / (strands - 1) - 0.5) * spread;
        const wave = Math.sin(point.x * 0.11 + point.y * 0.07 + strand * 1.7) * width * 0.05;
        ctx.globalAlpha = 0.28 + (1 - Math.abs(offset) / Math.max(1, spread / 2)) * 0.5;
        ctx.beginPath();
        ctx.moveTo(-width * 0.18, offset + wave);
        ctx.lineTo(width * 0.22, offset - wave * 0.4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, width / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = color;
  };

  if (points.length === 1) {
    stampTip(points[0], 0);
    return;
  }

  const spacing = Math.max(0.08, style.settings.spacing);
  if (style.tip === "round" && spacing <= 0.22) {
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
  } else {
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      const next = points[Math.min(points.length - 1, index + 1)];
      const previous = points[Math.max(0, index - 1)];
      const angle = Math.atan2(next.y - previous.y, next.x - previous.x);
      if (index === 0) {
        stampTip(point, angle);
        continue;
      }
      const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
      const width = pressureWidth(baseWidth, brushPressure(point.pressure, style));
      const steps = Math.max(1, Math.ceil(distance / Math.max(1, width * spacing)));
      for (let step = 1; step <= steps; step += 1) {
        const t = step / steps;
        stampTip(
          {
            x: previous.x + (point.x - previous.x) * t,
            y: previous.y + (point.y - previous.y) * t,
            pressure: previous.pressure + (point.pressure - previous.pressure) * t,
          },
          angle,
        );
      }
    }
  }

  if (style.grain || style.settings.grain > 0.2) {
    ctx.fillStyle = color;
    const grain = Math.max(style.settings.grain, style.grain ? 0.4 : 0);
    for (let index = 0; index < points.length; index += 2) {
      const point = points[index];
      const radius = pressureWidth(baseWidth, brushPressure(point.pressure, style)) / 2;
      for (let speck = 0; speck < 3; speck += 1) {
        const angle = (index * 1.7 + speck * 2.1) % (Math.PI * 2);
        const distance = radius * (0.25 + ((index + speck) % 5) * 0.12);
        ctx.globalAlpha = 0.16 + grain * 0.28;
        ctx.beginPath();
        ctx.arc(point.x + Math.cos(angle) * distance, point.y + Math.sin(angle) * distance, Math.max(0.4, radius * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

function applyTaper(points: StrokePoint[], taper: number): StrokePoint[] {
  if (points.length < 3 || taper <= 0.02) {
    return points;
  }
  const span = Math.max(2, Math.round(points.length * Math.min(0.45, taper)));
  return points.map((point, index) => {
    const fromStart = Math.min(1, index / span);
    const fromEnd = Math.min(1, (points.length - 1 - index) / span);
    return { ...point, pressure: point.pressure * Math.min(fromStart, fromEnd) };
  });
}

export function drawVariableStroke(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  baseWidth: number,
  color: string,
  opacity: number,
  composite: GlobalCompositeOperation = "source-over",
  brush: string = "marker",
  alphaLocked = false,
  customBrushes: CustomBrush[] = [],
  settings?: BrushSettings,
): void {
  if (points.length === 0) {
    return;
  }

  const style = resolveBrush(brush, customBrushes);
  const merged = { ...style.settings, ...settings };
  const width = Math.max(1, baseWidth * style.widthScale);
  const tapered = applyTaper(points, merged.taper);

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
  paintRibbon(ribbon, tapered, width, color, { ...style, settings: merged });

  ctx.save();
  ctx.globalCompositeOperation = alphaLocked && composite === "source-over" ? "source-atop" : composite;
  ctx.globalAlpha = opacity * style.opacityScale * merged.flow;
  if (style.blur > 0) {
    ctx.filter = `blur(${style.blur}px)`;
  }
  ctx.drawImage(canvas, minX - pad, minY - pad);
  ctx.restore();
}

export function konvaRawContext(context: { _context?: CanvasRenderingContext2D }): CanvasRenderingContext2D | null {
  return context._context ?? null;
}
