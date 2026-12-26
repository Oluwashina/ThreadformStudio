import { DEFAULT_ADJUSTMENTS, DEFAULT_CURVE } from "@/lib/canvas/defaults";
import type { LayerAdjustments } from "@/types/studio";

export function normalizeAdjustments(adjustments?: Partial<LayerAdjustments> | null): LayerAdjustments {
  return {
    ...DEFAULT_ADJUSTMENTS,
    ...adjustments,
    curve: adjustments?.curve ? [...adjustments.curve] : [...DEFAULT_CURVE],
  };
}

export function adjustmentsAreDefault(adjustments: LayerAdjustments): boolean {
  return (
    adjustments.brightness === 0 &&
    adjustments.contrast === 0 &&
    !adjustments.invert &&
    !adjustments.grayscale &&
    adjustments.hue === 0 &&
    adjustments.saturation === 0 &&
    adjustments.lightness === 0 &&
    adjustments.curve.every((value, index) => value === DEFAULT_CURVE[index])
  );
}

export function layerFilterCss(layerId: string, adjustments?: LayerAdjustments | null): string {
  const next = normalizeAdjustments(adjustments);
  const parts = [
    `brightness(${1 + next.brightness + next.lightness})`,
    `contrast(${1 + next.contrast})`,
    next.invert ? "invert(1)" : "invert(0)",
    next.grayscale ? "grayscale(1)" : "grayscale(0)",
    `hue-rotate(${next.hue}deg)`,
    `saturate(${Math.max(0, 1 + next.saturation)})`,
  ];
  if (!next.curve.every((value, index) => value === DEFAULT_CURVE[index])) {
    parts.push(`url(#curve-${layerId})`);
  }
  return parts.join(" ");
}

function curveLookup(curve: LayerAdjustments["curve"]): Uint8ClampedArray {
  const table = new Uint8ClampedArray(256);
  const stops = [0, 0.25, 0.5, 0.75, 1];
  for (let index = 0; index < 256; index += 1) {
    const t = index / 255;
    let slot = 0;
    while (slot < stops.length - 2 && t > stops[slot + 1]) {
      slot += 1;
    }
    const local = (t - stops[slot]) / (stops[slot + 1] - stops[slot]);
    const value = curve[slot] + (curve[slot + 1] - curve[slot]) * local;
    table[index] = Math.round(Math.min(1, Math.max(0, value)) * 255);
  }
  return table;
}

export function applyLayerAdjustments(canvas: HTMLCanvasElement, adjustments?: LayerAdjustments | null): void {
  const next = normalizeAdjustments(adjustments);
  if (adjustmentsAreDefault(next)) {
    return;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const curve = curveLookup(next.curve);
  const brightness = 1 + next.brightness + next.lightness;
  const contrast = 1 + next.contrast;
  const saturation = Math.max(0, 1 + next.saturation);

  for (let index = 0; index < image.data.length; index += 4) {
    let red = image.data[index] / 255;
    let green = image.data[index + 1] / 255;
    let blue = image.data[index + 2] / 255;

    red = (red - 0.5) * contrast + 0.5;
    green = (green - 0.5) * contrast + 0.5;
    blue = (blue - 0.5) * contrast + 0.5;
    red *= brightness;
    green *= brightness;
    blue *= brightness;

    if (next.grayscale) {
      const gray = red * 0.299 + green * 0.587 + blue * 0.114;
      red = gray;
      green = gray;
      blue = gray;
    }

    if (next.hue !== 0 || next.saturation !== 0) {
      const max = Math.max(red, green, blue);
      const min = Math.min(red, green, blue);
      const lightness = (max + min) / 2;
      const delta = max - min;
      let sat = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
      let currentHue = 0;
      if (delta !== 0) {
        if (max === red) {
          currentHue = ((green - blue) / delta) % 6;
        } else if (max === green) {
          currentHue = (blue - red) / delta + 2;
        } else {
          currentHue = (red - green) / delta + 4;
        }
      }
      currentHue = (currentHue * 60 + next.hue + 360) % 360;
      sat = Math.min(1, Math.max(0, sat * saturation));
      const chroma = (1 - Math.abs(2 * lightness - 1)) * sat;
      const huePrime = currentHue / 60;
      const x = chroma * (1 - Math.abs((huePrime % 2) - 1));
      let r = 0;
      let g = 0;
      let b = 0;
      if (huePrime < 1) {
        r = chroma;
        g = x;
      } else if (huePrime < 2) {
        r = x;
        g = chroma;
      } else if (huePrime < 3) {
        g = chroma;
        b = x;
      } else if (huePrime < 4) {
        g = x;
        b = chroma;
      } else if (huePrime < 5) {
        r = x;
        b = chroma;
      } else {
        r = chroma;
        b = x;
      }
      const match = lightness - chroma / 2;
      red = r + match;
      green = g + match;
      blue = b + match;
    }

    if (next.invert) {
      red = 1 - red;
      green = 1 - green;
      blue = 1 - blue;
    }

    image.data[index] = curve[Math.round(Math.min(1, Math.max(0, red)) * 255)];
    image.data[index + 1] = curve[Math.round(Math.min(1, Math.max(0, green)) * 255)];
    image.data[index + 2] = curve[Math.round(Math.min(1, Math.max(0, blue)) * 255)];
  }

  ctx.putImageData(image, 0, 0);
}

export function curveTableValues(curve: LayerAdjustments["curve"]): string {
  return curveLookup(curve)
    .reduce<string[]>((values, value) => {
      values.push((value / 255).toFixed(4));
      return values;
    }, [])
    .join(" ");
}
