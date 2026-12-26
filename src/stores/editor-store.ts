import { create } from "zustand";
import { brushForDrawingTool } from "@/lib/canvas/brushes";
import { cloneDocument, createLayer } from "@/lib/canvas/defaults";
import { defaultVanishingPoints, normalizePerspective } from "@/lib/canvas/perspective";
import { mirroredShapes, mirroredStrokes, type SymmetryMode } from "@/lib/canvas/symmetry";
import { normalizeHex } from "@/lib/color";
import { createId, nowIso } from "@/lib/ids";
import type {
  AssetRecord,
  CanvasDocument,
  CanvasObject,
  DesignVariation,
  BrushId,
  DrawingTool,
  ImageObject,
  Layer,
  LayerKind,
  Palette,
  PerspectiveGuide,
  PerspectiveMode,
  Project,
  SaveStatus,
  ShapeObject,
  StrokeObject,
  TextAlign,
  TextObject,
} from "@/types/studio";

const HISTORY_LIMIT = 50;

interface EditorState {
  ready: boolean;
  project: Project | null;
  variations: DesignVariation[];
  document: CanvasDocument | null;
  assets: Record<string, AssetRecord>;
  palettes: Palette[];
  tool: DrawingTool;
  brushId: BrushId;
  color: string;
  strokeWidth: number;
  opacity: number;
  streamline: number;
  pressureSmoothing: number;
  notice: string | null;
  zoom: number;
  pan: { x: number; y: number };
  canvasFlipped: boolean;
  symmetry: SymmetryMode;
  recentColors: string[];
  layerClipboard: CanvasObject[] | null;
  textSize: number;
  textFont: string;
  textAlign: TextAlign;
  editingTextId: string | null;
  selectedObjectId: string | null;
  activeLayerId: string | null;
  history: CanvasDocument[];
  historyIndex: number;
  saveStatus: SaveStatus;
  leftOpen: boolean;
  rightOpen: boolean;
  spacePanning: boolean;
  hydrate: (payload: {
    project: Project;
    variations: DesignVariation[];
    document: CanvasDocument;
    assets: AssetRecord[];
    palettes: Palette[];
  }) => void;
  reset: () => void;
  setTool: (tool: DrawingTool) => void;
  setBrush: (brushId: BrushId, tool?: DrawingTool) => void;
  setColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
  setStreamline: (streamline: number) => void;
  setPressureSmoothing: (pressureSmoothing: number) => void;
  setNotice: (notice: string | null) => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  toggleCanvasFlip: () => void;
  setSymmetry: (symmetry: SymmetryMode) => void;
  setTextSize: (textSize: number) => void;
  setTextFont: (textFont: string) => void;
  setTextAlign: (textAlign: TextAlign) => void;
  setEditingTextId: (editingTextId: string | null) => void;
  setPerspective: (patch: Partial<PerspectiveGuide>, commit?: boolean) => void;
  setPerspectiveMode: (mode: PerspectiveMode) => void;
  setSelectedObjectId: (id: string | null) => void;
  setActiveLayerId: (id: string) => void;
  setSaveStatus: (status: SaveStatus) => void;
  setProject: (project: Project) => void;
  setVariations: (variations: DesignVariation[]) => void;
  toggleLeft: () => void;
  toggleRight: () => void;
  setLeftOpen: (open: boolean) => void;
  setRightOpen: (open: boolean) => void;
  setSpacePanning: (value: boolean) => void;
  commitDocument: (document: CanvasDocument) => void;
  addStroke: (stroke: StrokeObject) => void;
  addShape: (shape: ShapeObject) => void;
  addText: (text: TextObject) => void;
  addImage: (image: ImageObject, layerId?: string) => void;
  updateObject: (objectId: string, patch: Partial<CanvasObject>) => void;
  deleteSelected: () => void;
  addLayer: (kind?: LayerKind) => void;
  renameLayer: (layerId: string, name: string) => void;
  deleteLayer: (layerId: string) => void;
  toggleLayerVisibility: (layerId: string) => void;
  toggleLayerLock: (layerId: string) => void;
  toggleLayerClip: (layerId: string) => void;
  toggleLayerBlend: (layerId: string) => void;
  toggleLayerAlphaLock: (layerId: string) => void;
  replaceLayerObjects: (layerId: string, objects: CanvasObject[]) => void;
  setLayerOpacity: (layerId: string, opacity: number) => void;
  reorderLayer: (layerId: string, direction: "up" | "down") => void;
  duplicateLayer: (layerId: string) => void;
  mergeLayerDown: (layerId: string) => void;
  clearLayer: (layerId: string) => void;
  copyLayer: (layerId: string) => void;
  pasteLayer: () => void;
  setBackground: (background: string) => void;
  upsertAsset: (asset: AssetRecord) => void;
  setPalettes: (palettes: Palette[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

function findObjectLayer(document: CanvasDocument, objectId: string): Layer | undefined {
  return document.layers.find((layer) => layer.objects.some((object) => object.id === objectId));
}

function normalizeDocument(document: CanvasDocument): CanvasDocument {
  const next = cloneDocument(document);
  next.layers = next.layers.map((layer) => ({
    ...layer,
    clipped: Boolean(layer.clipped),
    alphaLocked: Boolean(layer.alphaLocked),
    blendMode: layer.blendMode === "multiply" ? "multiply" : "normal",
  }));
  next.perspective = normalizePerspective(next.perspective, next.width, next.height);
  return next;
}

function pushHistory(history: CanvasDocument[], historyIndex: number, document: CanvasDocument) {
  const nextHistory = history.slice(0, historyIndex + 1);
  nextHistory.push(cloneDocument(document));
  if (nextHistory.length > HISTORY_LIMIT) {
    nextHistory.shift();
  }
  return {
    history: nextHistory,
    historyIndex: nextHistory.length - 1,
  };
}

const initialState = {
  ready: false,
  project: null,
  variations: [] as DesignVariation[],
  document: null as CanvasDocument | null,
  assets: {} as Record<string, AssetRecord>,
  palettes: [] as Palette[],
  tool: "brush" as DrawingTool,
  brushId: "marker" as BrushId,
  color: "#1c1917",
  strokeWidth: 4,
  opacity: 1,
  streamline: 0.5,
  pressureSmoothing: 0.4,
  notice: null as string | null,
  zoom: 1,
  pan: { x: 0, y: 0 },
  canvasFlipped: false,
  symmetry: "off" as SymmetryMode,
  recentColors: ["#1c1917"] as string[],
  layerClipboard: null as CanvasObject[] | null,
  textSize: 36,
  textFont: "Cormorant Garamond, Georgia, serif",
  textAlign: "left" as TextAlign,
  editingTextId: null as string | null,
  selectedObjectId: null as string | null,
  activeLayerId: null as string | null,
  history: [] as CanvasDocument[],
  historyIndex: -1,
  saveStatus: "saved" as SaveStatus,
  leftOpen: true,
  rightOpen: true,
  spacePanning: false,
};

export const useEditorStore = create<EditorState>((set, get) => ({
  ...initialState,

  hydrate: ({ project, variations, document, assets, palettes }) => {
    const drawingLayer =
      [...document.layers].reverse().find((layer) => layer.kind === "drawing" && !layer.locked) ??
      document.layers[document.layers.length - 1];

    set({
      ready: true,
      project,
      variations,
      document: normalizeDocument(document),
      assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])),
      palettes,
      activeLayerId: drawingLayer?.id ?? document.layers[0]?.id ?? null,
      selectedObjectId: null,
      history: [normalizeDocument(document)],
      historyIndex: 0,
      saveStatus: "saved",
      zoom: 1,
      pan: { x: 0, y: 0 },
      canvasFlipped: false,
      symmetry: "off",
      editingTextId: null,
      brushId: "marker",
      tool: "brush",
    });
  },

  reset: () => set({ ...initialState }),

  setTool: (tool) =>
    set({
      tool,
      brushId: brushForDrawingTool(tool, get().brushId),
      selectedObjectId: tool === "select" ? get().selectedObjectId : null,
    }),
  setBrush: (brushId, tool = "brush") =>
    set({
      brushId,
      tool,
      selectedObjectId: null,
    }),
  setColor: (color) => {
    const next = normalizeHex(color) ?? color;
    const recentColors = [next, ...get().recentColors.filter((item) => item !== next)].slice(0, 12);
    const { document, selectedObjectId } = get();
    if (document && selectedObjectId) {
      const layer = findObjectLayer(document, selectedObjectId);
      const selected = layer?.objects.find((object) => object.id === selectedObjectId);
      if (selected?.type === "text" && selected.color !== next && !layer?.locked) {
        get().updateObject(selected.id, { color: next });
      }
    }
    set({ color: next, recentColors });
  },
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
  setOpacity: (opacity) => set({ opacity }),
  setStreamline: (streamline) => set({ streamline }),
  setPressureSmoothing: (pressureSmoothing) => set({ pressureSmoothing }),
  setNotice: (notice) => set({ notice }),
  setZoom: (zoom) => set({ zoom }),
  setPan: (pan) => set({ pan }),
  toggleCanvasFlip: () => set({ canvasFlipped: !get().canvasFlipped }),
  setSymmetry: (symmetry) => set({ symmetry }),
  setTextSize: (textSize) => set({ textSize }),
  setTextFont: (textFont) => set({ textFont }),
  setTextAlign: (textAlign) => set({ textAlign }),
  setEditingTextId: (editingTextId) => set({ editingTextId }),
  setPerspective: (patch, commit = true) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    next.perspective = normalizePerspective({ ...normalizePerspective(document.perspective, document.width, document.height), ...patch }, document.width, document.height);
    if (commit) {
      get().commitDocument(next);
      return;
    }
    set({ document: next, saveStatus: "unsaved" });
  },
  setPerspectiveMode: (mode) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const current = normalizePerspective(document.perspective, document.width, document.height);
    get().setPerspective({
      mode,
      visible: mode !== "off",
      vanishingPoints: mode === "off" ? current.vanishingPoints : defaultVanishingPoints(mode, document.width, document.height),
      horizonY: Math.round(document.height * 0.42),
    });
  },
  setSelectedObjectId: (selectedObjectId) => set({ selectedObjectId }),
  setActiveLayerId: (activeLayerId) => set({ activeLayerId }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setProject: (project) => set({ project }),
  setVariations: (variations) => set({ variations }),
  toggleLeft: () => set({ leftOpen: !get().leftOpen }),
  toggleRight: () => set({ rightOpen: !get().rightOpen }),
  setLeftOpen: (leftOpen) => set({ leftOpen }),
  setRightOpen: (rightOpen) => set({ rightOpen }),
  setSpacePanning: (spacePanning) => set({ spacePanning }),

  commitDocument: (document) => {
    const historyState = pushHistory(get().history, get().historyIndex, document);
    set({
      document: cloneDocument(document),
      saveStatus: "unsaved",
      ...historyState,
    });
  },

  addStroke: (stroke) => {
    const { document, activeLayerId } = get();
    if (!document || !activeLayerId) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === activeLayerId);
    if (!layer || layer.locked) {
      return;
    }
    const stamped = { ...stroke, alphaLocked: Boolean(layer.alphaLocked) };
    layer.objects.push(stamped);
    for (const mirrored of mirroredStrokes(stamped, get().symmetry, next.width, next.height)) {
      layer.objects.push({ ...mirrored, alphaLocked: Boolean(layer.alphaLocked) });
    }
    get().commitDocument(next);
  },

  addShape: (shape) => {
    const { document, activeLayerId } = get();
    if (!document || !activeLayerId) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === activeLayerId);
    if (!layer || layer.locked) {
      return;
    }
    const stamped = { ...shape, rotation: shape.rotation ?? 0, alphaLocked: Boolean(layer.alphaLocked) };
    layer.objects.push(stamped);
    for (const mirrored of mirroredShapes(stamped, get().symmetry, next.width, next.height)) {
      layer.objects.push({ ...mirrored, alphaLocked: Boolean(layer.alphaLocked) });
    }
    get().commitDocument(next);
  },

  addText: (text) => {
    const { document, activeLayerId } = get();
    if (!document || !activeLayerId) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === activeLayerId);
    if (!layer || layer.locked) {
      return;
    }
    layer.objects.push({ ...text, rotation: text.rotation ?? 0 });
    get().commitDocument(next);
    set({ selectedObjectId: text.id, editingTextId: text.id, tool: "select" });
  },

  addImage: (image, layerId) => {
    const { document, activeLayerId } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const targetId =
      layerId ??
      next.layers.find((layer) => layer.kind === (image.kind === "croquis" ? "figure" : "reference"))?.id ??
      activeLayerId;
    const layer = next.layers.find((item) => item.id === targetId);
    if (!layer) {
      return;
    }
    layer.objects.push(image);
    get().commitDocument(next);

    if (image.kind === "fill" || image.kind === "smudge") {
      set({ selectedObjectId: null });
      return;
    }

    if (image.kind === "croquis") {
      const drawingLayer =
        next.layers.find((item) => item.kind === "drawing" && !item.locked && item.visible) ??
        [...next.layers].reverse().find((item) => !item.locked && item.visible);
      set({
        selectedObjectId: null,
        tool: "brush",
        activeLayerId: drawingLayer?.id ?? activeLayerId,
      });
      return;
    }

    set({ selectedObjectId: image.id, tool: "select", activeLayerId: layer.id });
  },

  updateObject: (objectId, patch) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = findObjectLayer(next, objectId);
    if (!layer || layer.locked) {
      return;
    }
    layer.objects = layer.objects.map((object) =>
      object.id === objectId ? ({ ...object, ...patch } as CanvasObject) : object,
    );
    get().commitDocument(next);
  },

  deleteSelected: () => {
    const { document, selectedObjectId } = get();
    if (!document || !selectedObjectId) {
      return;
    }
    const next = cloneDocument(document);
    const layer = findObjectLayer(next, selectedObjectId);
    if (!layer || layer.locked) {
      return;
    }
    const target = layer.objects.find((object) => object.id === selectedObjectId);
    if (target?.type === "image" && target.locked) {
      return;
    }
    layer.objects = layer.objects.filter((object) => object.id !== selectedObjectId);
    get().commitDocument(next);
    set({ selectedObjectId: null, editingTextId: null });
  },

  addLayer: (kind = "drawing") => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = createLayer(kind);
    next.layers.push(layer);
    get().commitDocument(next);
    set({ activeLayerId: layer.id });
  },

  renameLayer: (layerId, name) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.name = name;
    get().commitDocument(next);
  },

  deleteLayer: (layerId) => {
    const { document } = get();
    if (!document || document.layers.length <= 1) {
      return;
    }
    const next = cloneDocument(document);
    next.layers = next.layers.filter((layer) => layer.id !== layerId);
    get().commitDocument(next);
    set({ activeLayerId: next.layers[next.layers.length - 1]?.id ?? null, selectedObjectId: null });
  },

  toggleLayerVisibility: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.visible = !layer.visible;
    get().commitDocument(next);
  },

  toggleLayerLock: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.locked = !layer.locked;
    get().commitDocument(next);
  },

  toggleLayerClip: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const index = document.layers.findIndex((item) => item.id === layerId);
    if (index <= 0) {
      return;
    }
    const next = cloneDocument(document);
    next.layers[index].clipped = !next.layers[index].clipped;
    get().commitDocument(next);
  },

  toggleLayerAlphaLock: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.alphaLocked = !layer.alphaLocked;
    get().commitDocument(next);
  },

  toggleLayerBlend: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.blendMode = layer.blendMode === "multiply" ? "normal" : "multiply";
    get().commitDocument(next);
  },

  replaceLayerObjects: (layerId, objects) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer || layer.locked) {
      return;
    }
    layer.objects = objects;
    get().commitDocument(next);
  },

  setLayerOpacity: (layerId, opacity) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.opacity = opacity;
    get().commitDocument(next);
  },

  reorderLayer: (layerId, direction) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const index = next.layers.findIndex((layer) => layer.id === layerId);
    const target = direction === "up" ? index + 1 : index - 1;
    if (index < 0 || target < 0 || target >= next.layers.length) {
      return;
    }
    const [layer] = next.layers.splice(index, 1);
    next.layers.splice(target, 0, layer);
    get().commitDocument(next);
  },

  duplicateLayer: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const index = next.layers.findIndex((layer) => layer.id === layerId);
    if (index < 0) {
      return;
    }
    const source = next.layers[index];
    const copy: Layer = {
      ...structuredClone(source),
      id: createId(),
      name: `${source.name} copy`,
      locked: false,
      objects: source.objects.map((object) => ({ ...structuredClone(object), id: createId() })),
    };
    next.layers.splice(index + 1, 0, copy);
    get().commitDocument(next);
    set({ activeLayerId: copy.id, selectedObjectId: null });
  },

  mergeLayerDown: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const index = document.layers.findIndex((layer) => layer.id === layerId);
    if (index <= 0) {
      return;
    }
    const next = cloneDocument(document);
    const current = next.layers[index];
    const below = next.layers[index - 1];
    if (current.locked || below.locked) {
      return;
    }
    below.objects = [...below.objects, ...current.objects];
    next.layers.splice(index, 1);
    get().commitDocument(next);
    set({ activeLayerId: below.id, selectedObjectId: null });
  },

  clearLayer: (layerId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer || layer.locked) {
      return;
    }
    layer.objects = [];
    get().commitDocument(next);
    set({ selectedObjectId: null });
  },

  copyLayer: (layerId) => {
    const layer = get().document?.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    set({
      layerClipboard: layer.objects.map((object) => structuredClone(object)),
      notice: "Layer copied",
    });
  },

  pasteLayer: () => {
    const { document, activeLayerId, layerClipboard } = get();
    if (!document || !activeLayerId || !layerClipboard) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === activeLayerId);
    if (!layer || layer.locked) {
      return;
    }
    layer.objects.push(...layerClipboard.map((object) => ({ ...structuredClone(object), id: createId() })));
    get().commitDocument(next);
    set({ notice: "Layer pasted" });
  },

  setBackground: (background) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    next.background = background;
    get().commitDocument(next);
  },

  upsertAsset: (asset) => set({ assets: { ...get().assets, [asset.id]: asset } }),
  setPalettes: (palettes) => set({ palettes }),

  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex <= 0) {
      return;
    }
    const nextIndex = historyIndex - 1;
    set({
      historyIndex: nextIndex,
      document: cloneDocument(history[nextIndex]),
      saveStatus: "unsaved",
      selectedObjectId: null,
    });
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex >= history.length - 1) {
      return;
    }
    const nextIndex = historyIndex + 1;
    set({
      historyIndex: nextIndex,
      document: cloneDocument(history[nextIndex]),
      saveStatus: "unsaved",
      selectedObjectId: null,
    });
  },

  canUndo: () => get().historyIndex > 0,
  canRedo: () => get().historyIndex < get().history.length - 1,
}));

export function createStrokeId(): string {
  return createId();
}

export function touchProjectTimestamp(project: Project): Project {
  return { ...project, updatedAt: nowIso() };
}
