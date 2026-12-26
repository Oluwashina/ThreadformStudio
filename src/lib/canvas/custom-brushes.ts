import { DEFAULT_BRUSH_SETTINGS } from "@/lib/canvas/brushes";
import { createId } from "@/lib/ids";
import type { BrushId, CustomBrush } from "@/types/studio";

const STORAGE_KEY = "threadform-custom-brushes";

export function loadCustomBrushes(): CustomBrush[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomBrush[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomBrushes(brushes: CustomBrush[]): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(brushes));
}

export function duplicateBrush(base: BrushId, label: string, settings = DEFAULT_BRUSH_SETTINGS): CustomBrush {
  return {
    id: `custom-${createId()}`,
    label: `${label} copy`,
    base,
    settings: { ...settings },
    widthScale: 1,
    opacityScale: 1,
  };
}

export function exportCustomBrushes(brushes: CustomBrush[]): void {
  const blob = new Blob([JSON.stringify(brushes, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "threadform-brushes.json";
  link.click();
  URL.revokeObjectURL(url);
}

export async function importCustomBrushes(file: File): Promise<CustomBrush[]> {
  const text = await file.text();
  const parsed = JSON.parse(text) as CustomBrush[];
  if (!Array.isArray(parsed)) {
    throw new Error("Brush file is not a list of brushes.");
  }
  return parsed.filter((brush) => brush.id && brush.base && brush.settings);
}
