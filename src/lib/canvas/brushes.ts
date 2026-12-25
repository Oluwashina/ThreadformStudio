import type { BrushId, StrokeTool } from "@/types/studio";

export interface BrushStyle {
  id: BrushId;
  label: string;
  widthScale: number;
  opacityScale: number;
  pressureFloor: number;
  blur: number;
  grain: boolean;
}

export const BRUSHES: Record<BrushId, BrushStyle> = {
  pencil: {
    id: "pencil",
    label: "Pencil",
    widthScale: 0.55,
    opacityScale: 0.88,
    pressureFloor: 0.35,
    blur: 0,
    grain: true,
  },
  ink: {
    id: "ink",
    label: "Ink",
    widthScale: 1,
    opacityScale: 1,
    pressureFloor: 0.12,
    blur: 0,
    grain: false,
  },
  marker: {
    id: "marker",
    label: "Marker",
    widthScale: 1.45,
    opacityScale: 0.7,
    pressureFloor: 0.72,
    blur: 0,
    grain: false,
  },
  wash: {
    id: "wash",
    label: "Wash",
    widthScale: 2.3,
    opacityScale: 0.34,
    pressureFloor: 0.55,
    blur: 7,
    grain: false,
  },
};

export function brushForTool(tool: StrokeTool | string): BrushId {
  if (tool === "pencil") {
    return "pencil";
  }
  if (tool === "pen" || tool === "line") {
    return "ink";
  }
  if (tool === "wash") {
    return "wash";
  }
  return "marker";
}

export function brushWidth(baseWidth: number, brush: BrushId): number {
  return Math.max(1, baseWidth * BRUSHES[brush].widthScale);
}
