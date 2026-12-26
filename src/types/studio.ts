export const PROJECT_CATEGORIES = [
  "illustration",
  "collection",
  "lookbook",
  "textile",
  "costume",
  "other",
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export const CANVAS_PRESETS = [
  { id: "portrait", label: "Portrait figure", width: 1200, height: 1600 },
  { id: "square", label: "Square study", width: 1400, height: 1400 },
  { id: "landscape", label: "Presentation sheet", width: 1920, height: 1280 },
  { id: "a4", label: "A4 portrait", width: 1240, height: 1754 },
] as const;

export type LayerKind = "figure" | "garment" | "color" | "reference" | "drawing";

export type DrawingTool =
  | "select"
  | "pan"
  | "pencil"
  | "brush"
  | "pen"
  | "liner"
  | "charcoal"
  | "eraser"
  | "line"
  | "rect"
  | "ellipse"
  | "eyedropper"
  | "fill"
  | "wash"
  | "smudge"
  | "blur"
  | "sharpen"
  | "text";

export type SaveStatus = "saved" | "saving" | "unsaved" | "error";

export type StrokeTool = "pencil" | "brush" | "pen" | "liner" | "charcoal" | "wash" | "eraser" | "line";

export type BrushId =
  | "pencil"
  | "primary-pencil"
  | "ink"
  | "liner"
  | "technical"
  | "fountain"
  | "ballpoint"
  | "felt"
  | "tattoo"
  | "marker"
  | "vintage-marker"
  | "marker-fine"
  | "marker-bullet"
  | "marker-chisel"
  | "marker-broad"
  | "marker-soft"
  | "chisel"
  | "paintbrush"
  | "acrylic"
  | "oil"
  | "airbrush"
  | "flow-airbrush"
  | "charcoal"
  | "pastel"
  | "wash"
  | "watercolor"
  | "color-builder"
  | "hard-eraser"
  | "soft-eraser"
  | "textured-eraser";

export type LayerBlendMode = "normal" | "multiply";

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface StrokeObject {
  id: string;
  type: "stroke";
  tool: StrokeTool;
  brush?: BrushId;
  color: string;
  strokeWidth: number;
  opacity: number;
  points: StrokePoint[];
  alphaLocked?: boolean;
}

export interface ShapeObject {
  id: string;
  type: "shape";
  shape: "rect" | "ellipse" | "line";
  color: string;
  strokeWidth: number;
  opacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  alphaLocked?: boolean;
}

export type TextAlign = "left" | "center" | "right";

export interface TextObject {
  id: string;
  type: "text";
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  align: TextAlign;
  color: string;
  opacity: number;
  rotation?: number;
}

export type PerspectiveMode = "off" | "1" | "2" | "3";

export interface PerspectiveGuide {
  mode: PerspectiveMode;
  vanishingPoints: { x: number; y: number }[];
  horizonY: number;
  snap: boolean;
  density: number;
  locked: boolean;
  visible: boolean;
}

export interface ImageObject {
  id: string;
  type: "image";
  assetId: string;
  kind: "reference" | "croquis" | "import" | "fill" | "smudge";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
}

export type CanvasObject = StrokeObject | ShapeObject | ImageObject | TextObject;

export interface Layer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  clipped: boolean;
  alphaLocked: boolean;
  blendMode: LayerBlendMode;
  opacity: number;
  objects: CanvasObject[];
}

export interface CanvasDocument {
  id: string;
  variationId: string;
  width: number;
  height: number;
  background: string;
  layers: Layer[];
  perspective?: PerspectiveGuide;
}

export interface AssetRecord {
  id: string;
  projectId: string;
  name: string;
  mimeType: string;
  width: number;
  height: number;
  src: string;
  storagePath?: string;
  createdAt: string;
}

export interface Palette {
  id: string;
  name: string;
  colors: string[];
  projectId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DesignVariation {
  id: string;
  projectId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  category: ProjectCategory;
  canvasWidth: number;
  canvasHeight: number;
  coverAssetId: string | null;
  thumbnail: string | null;
  activeVariationId: string;
  createdAt: string;
  updatedAt: string;
}

export type MoodboardElementType = "image" | "note" | "swatch" | "material";

export interface MoodboardElement {
  id: string;
  type: MoodboardElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  text?: string;
  color?: string;
  assetId?: string;
  material?: string;
}

export interface Moodboard {
  id: string;
  projectId: string;
  name: string;
  background: string;
  elements: MoodboardElement[];
  updatedAt: string;
}

export interface Profile {
  id: string;
  displayName: string;
  email?: string;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  category: ProjectCategory;
  canvasWidth: number;
  canvasHeight: number;
  coverFile?: File | null;
}

export interface StudioSnapshot {
  project: Project;
  variations: DesignVariation[];
  document: CanvasDocument;
  assets: AssetRecord[];
  palettes: Palette[];
  moodboard: Moodboard;
}
