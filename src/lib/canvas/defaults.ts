import { defaultPerspective } from "@/lib/canvas/perspective";
import { createId } from "@/lib/ids";
import type { CanvasDocument, Layer, LayerKind } from "@/types/studio";

export const DEFAULT_BACKGROUND = "#f4efe6";
export const DEFAULT_INK = "#1c1917";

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
    background: DEFAULT_BACKGROUND,
    perspective: defaultPerspective(width, height),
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
