import type { BrushId, BrushSettings, CustomBrush, DrawingTool, StrokeTool } from "@/types/studio";

export type BrushTip = "round" | "chisel" | "flat" | "air" | "hair" | "square";

export const DEFAULT_BRUSH_SETTINGS: BrushSettings = {
  spacing: 0.32,
  flow: 1,
  taper: 0.15,
  grain: 0.35,
};

export interface BrushStyle {
  id: BrushId | string;
  label: string;
  widthScale: number;
  opacityScale: number;
  pressureFloor: number;
  blur: number;
  grain: boolean;
  tip: BrushTip;
  settings: BrushSettings;
}

export interface BrushLibraryItem {
  id: string;
  label: string;
  brush?: BrushId;
  tool: DrawingTool;
}

export interface BrushSet {
  id: string;
  label: string;
  items: BrushLibraryItem[];
}

function style(
  id: BrushId,
  label: string,
  widthScale: number,
  opacityScale: number,
  pressureFloor: number,
  blur: number,
  grain: boolean,
  tip: BrushTip = "round",
  settings?: Partial<BrushSettings>,
): BrushStyle {
  return {
    id,
    label,
    widthScale,
    opacityScale,
    pressureFloor,
    blur,
    grain,
    tip,
    settings: {
      ...DEFAULT_BRUSH_SETTINGS,
      grain: grain ? 0.55 : 0.12,
      spacing: tip === "air" ? 0.28 : tip === "hair" ? 0.16 : tip === "round" ? 0.22 : 0.38,
      ...settings,
    },
  };
}

export const BRUSHES: Record<BrushId, BrushStyle> = {
  pencil: style("pencil", "Pencil", 0.55, 0.88, 0.35, 0, true),
  "primary-pencil": style("primary-pencil", "Primary Pencil", 0.62, 0.9, 0.3, 0, true),
  ink: style("ink", "Inking Pen", 1, 1, 0.12, 0, false),
  liner: style("liner", "Liner", 0.62, 1, 0.28, 0, false),
  technical: style("technical", "Technical Pen", 0.48, 1, 0.92, 0, false),
  fountain: style("fountain", "Fountain Pen", 0.9, 1, 0.08, 0, false),
  ballpoint: style("ballpoint", "Ballpoint Pen", 0.58, 0.94, 0.55, 0, false),
  felt: style("felt", "Felt-Tip Pen", 0.95, 0.86, 0.42, 0.4, false),
  tattoo: style("tattoo", "Tattoo Inker", 0.42, 1, 0.7, 0, false),
  marker: style("marker", "Marker", 1.45, 0.7, 0.72, 0, false),
  "vintage-marker": style("vintage-marker", "Vintage Marker", 1.55, 0.62, 0.68, 0.6, false, "flat"),
  "marker-fine": style("marker-fine", "Fine Tip", 0.7, 0.78, 0.8, 0, false),
  "marker-bullet": style("marker-bullet", "Bullet Tip", 1.15, 0.74, 0.76, 0, false),
  "marker-chisel": style("marker-chisel", "Chisel Marker", 1.7, 0.68, 0.78, 0, false, "chisel"),
  "marker-broad": style("marker-broad", "Broad Nib", 2.1, 0.66, 0.82, 0, false, "flat"),
  "marker-soft": style("marker-soft", "Soft Brush", 1.6, 0.58, 0.4, 1.2, false),
  "soft-hair": style("soft-hair", "Soft Hair", 1.35, 0.7, 0.08, 0.7, false, "hair", {
    spacing: 0.14,
    flow: 0.86,
    taper: 0.42,
    grain: 0.08,
  }),
  "flow-hair": style("flow-hair", "Flow Hair", 1.55, 0.36, 0.12, 1.2, false, "hair", {
    spacing: 0.18,
    flow: 0.4,
    taper: 0.28,
    grain: 0.05,
  }),
  chisel: style("chisel", "Chisel-Tip Pen", 1.35, 0.96, 0.5, 0, false, "chisel"),
  paintbrush: style("paintbrush", "Paintbrush", 1.8, 0.92, 0.18, 0.4, false),
  acrylic: style("acrylic", "Synthetic Acrylic", 1.9, 0.96, 0.22, 0.2, true, "flat"),
  oil: style("oil", "Synthetic Oil", 2.05, 0.9, 0.16, 0.8, true),
  airbrush: style("airbrush", "Airbrush", 2.6, 0.22, 0.2, 8, false, "air"),
  "flow-airbrush": style("flow-airbrush", "Flow Airbrush", 2.4, 0.28, 0.16, 6, false, "air"),
  charcoal: style("charcoal", "Charcoal", 1.2, 0.78, 0.22, 1, true),
  pastel: style("pastel", "Chalk Pastel", 1.5, 0.7, 0.28, 0.6, true, "flat"),
  wash: style("wash", "Wash", 2.3, 0.34, 0.55, 7, false),
  watercolor: style("watercolor", "Watercolor", 2.15, 0.3, 0.38, 5, true),
  "color-builder": style("color-builder", "Color Builder", 2.2, 0.18, 0.24, 4, false, "air"),
  "hard-eraser": style("hard-eraser", "Hard Eraser", 1.2, 1, 0.2, 0, false),
  "soft-eraser": style("soft-eraser", "Soft Eraser", 1.8, 0.7, 0.18, 6, false, "air"),
  "cashmere-eraser": style("cashmere-eraser", "Cashmere Eraser", 2.15, 0.4, 0.14, 9, false, "air", {
    spacing: 0.24,
    flow: 0.52,
    taper: 0.08,
    grain: 0.06,
  }),
  "square-eraser": style("square-eraser", "Square Eraser", 1.35, 1, 0.35, 0, false, "square", {
    spacing: 0.42,
    flow: 1,
    taper: 0,
    grain: 0.04,
  }),
  "textured-eraser": style("textured-eraser", "Textured Eraser", 1.5, 0.82, 0.24, 0.4, true),
  "kneaded-eraser": style("kneaded-eraser", "Kneaded Eraser", 1.7, 0.58, 0.2, 2.2, true, "round", {
    spacing: 0.26,
    flow: 0.7,
    taper: 0.1,
    grain: 0.48,
  }),
};

export const BRUSH_SETS: BrushSet[] = [
  {
    id: "basic",
    label: "Basic",
    items: [
      { id: "primary-pencil", label: "Primary Pencil", brush: "primary-pencil", tool: "brush" },
      { id: "vintage-marker", label: "Vintage Marker", brush: "vintage-marker", tool: "brush" },
      { id: "flow-airbrush", label: "Flow Airbrush", brush: "flow-airbrush", tool: "brush" },
      { id: "technical", label: "Technical Pen", brush: "technical", tool: "brush" },
      { id: "fountain", label: "Fountain Pen", brush: "fountain", tool: "brush" },
      { id: "watercolor", label: "Coarse Watercolor", brush: "watercolor", tool: "brush" },
      { id: "tattoo", label: "Tattoo Inker", brush: "tattoo", tool: "brush" },
      { id: "charcoal", label: "Charcoal Blend", brush: "charcoal", tool: "charcoal" },
      { id: "pastel", label: "Chalk Pastel", brush: "pastel", tool: "brush" },
      { id: "acrylic", label: "Synthetic Acrylic", brush: "acrylic", tool: "brush" },
      { id: "oil", label: "Synthetic Oil", brush: "oil", tool: "brush" },
      { id: "color-builder", label: "Color Builder", brush: "color-builder", tool: "brush" },
      { id: "cashmere-eraser", label: "Cashmere Eraser", brush: "cashmere-eraser", tool: "eraser" },
      { id: "textured-eraser", label: "Textured Eraser", brush: "textured-eraser", tool: "eraser" },
    ],
  },
  {
    id: "hair",
    label: "Hair",
    items: [
      { id: "soft-hair", label: "Soft Hair", brush: "soft-hair", tool: "brush" },
      { id: "flow-hair", label: "Flow Hair", brush: "flow-hair", tool: "brush" },
    ],
  },
  {
    id: "legacy",
    label: "Legacy",
    items: [
      { id: "pencil", label: "Pencil", brush: "pencil", tool: "pencil" },
      { id: "airbrush", label: "Airbrush", brush: "airbrush", tool: "brush" },
      { id: "marker", label: "Marker", brush: "marker", tool: "brush" },
      { id: "chisel", label: "Chisel-Tip Pen", brush: "chisel", tool: "brush" },
      { id: "ballpoint", label: "Ballpoint Pen", brush: "ballpoint", tool: "brush" },
      { id: "paintbrush", label: "Paintbrush", brush: "paintbrush", tool: "brush" },
      { id: "felt", label: "Felt-Tip Pen", brush: "felt", tool: "brush" },
      { id: "ink", label: "Inking Pen", brush: "ink", tool: "pen" },
    ],
  },
  {
    id: "markers",
    label: "Markers",
    items: [
      { id: "marker-fine", label: "Fine Tip", brush: "marker-fine", tool: "brush" },
      { id: "marker-bullet", label: "Bullet Tip", brush: "marker-bullet", tool: "brush" },
      { id: "marker-chisel", label: "Chisel Marker", brush: "marker-chisel", tool: "brush" },
      { id: "marker-broad", label: "Broad Nib", brush: "marker-broad", tool: "brush" },
      { id: "marker-soft", label: "Soft Brush", brush: "marker-soft", tool: "brush" },
    ],
  },
  {
    id: "texture",
    label: "Texture",
    items: [
      { id: "liner", label: "Liner", brush: "liner", tool: "liner" },
      { id: "wash", label: "Wash", brush: "wash", tool: "wash" },
      { id: "square-eraser", label: "Square Eraser", brush: "square-eraser", tool: "eraser" },
    ],
  },
  {
    id: "blend",
    label: "Blend",
    items: [
      { id: "smudge", label: "Smear", tool: "smudge" },
      { id: "blur", label: "Blur", tool: "blur" },
      { id: "sharpen", label: "Sharpen", tool: "sharpen" },
      { id: "hard-eraser", label: "Hard Eraser", brush: "hard-eraser", tool: "eraser" },
      { id: "soft-eraser", label: "Soft Eraser", brush: "soft-eraser", tool: "eraser" },
      { id: "cashmere-eraser", label: "Cashmere Eraser", brush: "cashmere-eraser", tool: "eraser" },
      { id: "square-eraser", label: "Square Eraser", brush: "square-eraser", tool: "eraser" },
      { id: "textured-eraser", label: "Textured Eraser", brush: "textured-eraser", tool: "eraser" },
      { id: "kneaded-eraser", label: "Kneaded Eraser", brush: "kneaded-eraser", tool: "eraser" },
    ],
  },
];

export const BRUSH_LIBRARY = BRUSH_SETS.flatMap((set) => set.items);

const TOOL_BRUSH: Partial<Record<DrawingTool, BrushId>> = {
  pencil: "pencil",
  liner: "liner",
  pen: "ink",
  charcoal: "charcoal",
  wash: "wash",
  eraser: "hard-eraser",
};

export function brushForTool(tool: StrokeTool | string): BrushId {
  if (tool === "pencil") {
    return "pencil";
  }
  if (tool === "liner") {
    return "liner";
  }
  if (tool === "pen" || tool === "line") {
    return "ink";
  }
  if (tool === "charcoal") {
    return "charcoal";
  }
  if (tool === "wash") {
    return "wash";
  }
  if (tool === "eraser") {
    return "hard-eraser";
  }
  return "marker";
}

export function resolveBrush(id: string | undefined, customBrushes: CustomBrush[] = []): BrushStyle {
  const custom = customBrushes.find((brush) => brush.id === id);
  if (custom) {
    const base = BRUSHES[custom.base] ?? BRUSHES.marker;
    return {
      ...base,
      id: custom.id,
      label: custom.label,
      widthScale: custom.widthScale,
      opacityScale: custom.opacityScale,
      settings: { ...base.settings, ...custom.settings },
      grain: custom.settings.grain > 0.2 || base.grain,
    };
  }
  if (id && id in BRUSHES) {
    return BRUSHES[id as BrushId];
  }
  return BRUSHES.marker;
}

export function brushForStroke(stroke: { tool: string; brush?: BrushId | string }): BrushId {
  if (stroke.brush && stroke.brush in BRUSHES) {
    return stroke.brush as BrushId;
  }
  return brushForTool(stroke.tool);
}

export function brushForDrawingTool(tool: DrawingTool, current: string): string {
  if (tool === "brush") {
    return current.endsWith("eraser") ? "marker" : current;
  }
  if (tool === "eraser") {
    return current.endsWith("eraser") ? current : "hard-eraser";
  }
  return TOOL_BRUSH[tool] ?? current;
}

export function isPaintBrushTool(tool: string): boolean {
  return (
    tool === "pencil" ||
    tool === "brush" ||
    tool === "pen" ||
    tool === "liner" ||
    tool === "charcoal" ||
    tool === "wash"
  );
}

export function isBlendTool(tool: string): boolean {
  return tool === "smudge" || tool === "blur" || tool === "sharpen";
}

export function brushWidth(baseWidth: number, brush: BrushId): number {
  return Math.max(1, baseWidth * BRUSHES[brush].widthScale);
}
