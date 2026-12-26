import type { StrokePoint } from "@/types/studio";

export function liquifyAlongStroke(
  canvas: HTMLCanvasElement,
  points: StrokePoint[],
  radius: number,
  strength: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || points.length < 2) {
    return;
  }

  const source = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const output = ctx.createImageData(canvas.width, canvas.height);
  output.data.set(source.data);
  const amount = Math.min(1, Math.max(0.08, strength));
  const reach = Math.max(8, radius);

  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const minX = Math.max(0, Math.floor(Math.min(from.x, to.x) - reach));
    const maxX = Math.min(canvas.width - 1, Math.ceil(Math.max(from.x, to.x) + reach));
    const minY = Math.max(0, Math.floor(Math.min(from.y, to.y) - reach));
    const maxY = Math.min(canvas.height - 1, Math.ceil(Math.max(from.y, to.y) + reach));

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const distance = Math.hypot(x - to.x, y - to.y);
        if (distance > reach) {
          continue;
        }
        const falloff = (1 - distance / reach) ** 2 * amount;
        const sampleX = Math.min(canvas.width - 1, Math.max(0, Math.round(x - dx * falloff)));
        const sampleY = Math.min(canvas.height - 1, Math.max(0, Math.round(y - dy * falloff)));
        const dest = (y * canvas.width + x) * 4;
        const src = (sampleY * canvas.width + sampleX) * 4;
        output.data[dest] = source.data[src];
        output.data[dest + 1] = source.data[src + 1];
        output.data[dest + 2] = source.data[src + 2];
        output.data[dest + 3] = source.data[src + 3];
      }
    }
    source.data.set(output.data);
  }

  ctx.putImageData(output, 0, 0);
}
