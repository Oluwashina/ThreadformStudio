import { defaultGuides } from "@/lib/canvas/guides";
import { defaultMeasurements } from "@/lib/canvas/measurements";
import { defaultPerspective } from "@/lib/canvas/perspective";
import { createId } from "@/lib/ids";
import { LAYER_BLEND_MODES, type CanvasDocument, type Layer, type LayerAdjustments, type LayerBlendMode, type LayerKind } from "@/types/studio";

export const DEFAULT_BACKGROUND = "#f4efe6";
export const DEFAULT_INK = "#1c1917";
export const DEFAULT_DPI = 72;

export const DEFAULT_CURVE: LayerAdjustments["curve"] = [0, 0.25, 0.5, 0.75, 1];

export const DEFAULT_ADJUSTMENTS: LayerAdjustments = {
  brightness: 0,
  contrast: 0,
  invert: false,
  grayscale: false,
  hue: 0,
  saturation: 0,
  lightness: 0,
  curve: [...DEFAULT_CURVE],
};

export function isBlendMode(value: string | undefined): value is LayerBlendMode {
  return Boolean(value && (LAYER_BLEND_MODES as readonly string[]).includes(value));
}

export function createLayer(kind: LayerKind, name?: string): Layer {
  const labels: Record<LayerKind, string> = {
    figure: "Figure",
    garment: "Garment",
    color: "Color",
    reference: "Reference",
    drawing: "Drawing",
  };

  return {
    id: createId(),
    name: name ?? labels[kind],
    kind,
    visible: true,
    locked: false,
    clipped: false,
    alphaLocked: false,
    blendMode: kind === "color" ? "multiply" : "normal",
    opacity: 1,
    objects: [],
    groupId: null,
    adjustments: { ...DEFAULT_ADJUSTMENTS, curve: [...DEFAULT_CURVE] },
    maskAssetId: null,
    maskEnabled: false,
  };
}

export function createEmptyDocument(
  variationId: string,
  width: number,
  height: number,
): CanvasDocument {
  const figure = createLayer("figure", "Croquis");
  figure.locked = true;
  figure.opacity = 0.55;

  return {
    id: createId(),
    variationId,
    width,
    height,
    dpi: DEFAULT_DPI,
    background: DEFAULT_BACKGROUND,
    perspective: defaultPerspective(width, height),
    guides: defaultGuides(width, height),
    measurements: defaultMeasurements(height),
    lookNotes: "",
    groups: [],
    layers: [
      createLayer("reference", "References"),
      figure,
      createLayer("garment", "Garment"),
      createLayer("color", "Color"),
      createLayer("drawing", "Linework"),
    ],
  };
}

export function cloneDocument(document: CanvasDocument): CanvasDocument {
  return structuredClone(document);
}
