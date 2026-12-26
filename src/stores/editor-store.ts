import { create } from "zustand";
import { BRUSHES, brushForDrawingTool, DEFAULT_BRUSH_SETTINGS } from "@/lib/canvas/brushes";
import { loadCustomBrushes, saveCustomBrushes } from "@/lib/canvas/custom-brushes";
import { normalizeAdjustments } from "@/lib/canvas/adjustments";
import { cloneDocument, createLayer, isBlendMode } from "@/lib/canvas/defaults";
import { normalizeGuides } from "@/lib/canvas/guides";
import { normalizeMeasurements } from "@/lib/canvas/measurements";
import { defaultVanishingPoints, normalizePerspective } from "@/lib/canvas/perspective";
import { cropDocument, resizeDocument } from "@/lib/canvas/resize-document";
import { combineMasks, invertMask, maskHasPixels } from "@/lib/canvas/selection";
import { defaultSymmetry, mirroredShapes, mirroredStrokes } from "@/lib/canvas/symmetry";
import { normalizeHex } from "@/lib/color";
import { createId, nowIso } from "@/lib/ids";
import type {
  AssetRecord,
  BrushSettings,
  CanvasDocument,
  CanvasObject,
  CustomBrush,
  DesignVariation,
  DrawingGuides,
  DrawingTool,
  FillKind,
  GuideKind,
  ImageObject,
  Layer,
  LayerAdjustments,
  LayerBlendMode,
  LayerKind,
  MeasurementGuides,
  Palette,
  PerspectiveGuide,
  PerspectiveMode,
  Project,
  SaveStatus,
  SelectionCombine,
  ShapeObject,
  StrokeAssist,
  StrokeObject,
  SymmetrySettings,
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
  brushId: string;
  color: string;
  secondaryColor: string;
  strokeWidth: number;
  opacity: number;
  streamline: number;
  pressureSmoothing: number;
  brushSettings: BrushSettings;
  customBrushes: CustomBrush[];
  strokeAssist: StrokeAssist;
  strokeAssistAmount: number;
  fillKind: FillKind;
  fillTolerance: number;
  fillSampleAll: boolean;
  fillGapClose: number;
  fabricAssetId: string | null;
  maskPaint: "hide" | "reveal";
  selectionMask: Uint8Array | null;
  selectionCombine: SelectionCombine;
  wandTolerance: number;
  notice: string | null;
  zoom: number;
  pan: { x: number; y: number };
  canvasFlipped: boolean;
  symmetry: SymmetrySettings;
  recentColors: string[];
  layerClipboard: CanvasObject[] | null;
  textSize: number;
  textFont: string;
  textAlign: TextAlign;
  editingTextId: string | null;
  selectedObjectId: string | null;
  activeLayerId: string | null;
  referenceOverlay: { src: string; opacity: number; visible: boolean } | null;
  compareVariationId: string | null;
  hintsOpen: boolean;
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
  setBrush: (brushId: string, tool?: DrawingTool) => void;
  setColor: (color: string) => void;
  setSecondaryColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
  setStreamline: (streamline: number) => void;
  setPressureSmoothing: (pressureSmoothing: number) => void;
  setBrushSettings: (patch: Partial<BrushSettings>) => void;
  setCustomBrushes: (brushes: CustomBrush[]) => void;
  setStrokeAssist: (strokeAssist: StrokeAssist) => void;
  setStrokeAssistAmount: (amount: number) => void;
  setFillKind: (fillKind: FillKind) => void;
  setFillTolerance: (fillTolerance: number) => void;
  setFillSampleAll: (fillSampleAll: boolean) => void;
  setFillGapClose: (fillGapClose: number) => void;
  setFabricAssetId: (fabricAssetId: string | null) => void;
  setMaskPaint: (maskPaint: "hide" | "reveal") => void;
  setLayerMask: (layerId: string, maskAssetId: string | null, enabled?: boolean) => void;
  setSelectionMask: (mask: Uint8Array | null, combine?: SelectionCombine) => void;
  invertSelection: () => void;
  selectAll: () => void;
  clearSelection: () => void;
  fitNonce: number;
  requestFit: () => void;
  setSelectionCombine: (selectionCombine: SelectionCombine) => void;
  setWandTolerance: (wandTolerance: number) => void;
  setNotice: (notice: string | null) => void;
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  toggleCanvasFlip: () => void;
  setSymmetry: (symmetry: SymmetrySettings["mode"] | Partial<SymmetrySettings>) => void;
  setGuides: (patch: Partial<DrawingGuides>, commit?: boolean) => void;
  setGuideKind: (kind: GuideKind) => void;
  setMeasurements: (patch: Partial<MeasurementGuides>) => void;
  setLookNotes: (lookNotes: string) => void;
  resizeCanvas: (width: number, height: number, dpi?: number) => void;
  cropCanvas: (x: number, y: number, width: number, height: number) => void;
  setReferenceOverlay: (overlay: { src: string; opacity: number; visible: boolean } | null) => void;
  setCompareVariationId: (id: string | null) => void;
  setHintsOpen: (open: boolean) => void;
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
  setLayerBlend: (layerId: string, blendMode: LayerBlendMode) => void;
  setLayerAdjustments: (layerId: string, patch: Partial<LayerAdjustments>) => void;
  toggleLayerAlphaLock: (layerId: string) => void;
  replaceLayerObjects: (layerId: string, objects: CanvasObject[]) => void;
  setLayerOpacity: (layerId: string, opacity: number) => void;
  addLayerGroup: () => void;
  assignLayerGroup: (layerId: string, groupId: string | null) => void;
  toggleGroupCollapsed: (groupId: string) => void;
  toggleGroupVisibility: (groupId: string) => void;
  toggleGroupLock: (groupId: string) => void;
  renameLayerGroup: (groupId: string, name: string) => void;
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
  next.dpi = next.dpi || 72;
  next.groups = next.groups ?? [];
  next.lookNotes = next.lookNotes ?? "";
  next.guides = normalizeGuides(next.guides, next.width, next.height);
  next.measurements = normalizeMeasurements(next.measurements, next.height);
  next.layers = next.layers.map((layer) => ({
    ...layer,
    clipped: Boolean(layer.clipped),
    alphaLocked: Boolean(layer.alphaLocked),
    blendMode: isBlendMode(layer.blendMode) ? layer.blendMode : "normal",
    groupId: layer.groupId ?? null,
    adjustments: normalizeAdjustments(layer.adjustments),
    maskAssetId: layer.maskAssetId ?? null,
    maskEnabled: Boolean(layer.maskEnabled),
  }));
  next.symmetry = next.symmetry ?? defaultSymmetry(next.width, next.height);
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
  brushId: "marker",
  color: "#1c1917",
  secondaryColor: "#c4a484",
  strokeWidth: 4,
  opacity: 1,
  streamline: 0.5,
  pressureSmoothing: 0.4,
  brushSettings: { ...DEFAULT_BRUSH_SETTINGS },
  customBrushes: [] as CustomBrush[],
  strokeAssist: "off" as StrokeAssist,
  strokeAssistAmount: 0.45,
  fillKind: "solid" as FillKind,
  fillTolerance: 48,
  fillSampleAll: true,
  fillGapClose: 4,
  fabricAssetId: null as string | null,
  maskPaint: "hide" as "hide" | "reveal",
  selectionMask: null as Uint8Array | null,
  selectionCombine: "replace" as SelectionCombine,
  wandTolerance: 32,
  notice: null as string | null,
  zoom: 1,
  pan: { x: 0, y: 0 },
  canvasFlipped: false,
  symmetry: defaultSymmetry(1200, 1600),
  recentColors: ["#1c1917"] as string[],
  layerClipboard: null as CanvasObject[] | null,
  textSize: 36,
  textFont: "Cormorant Garamond, Georgia, serif",
  textAlign: "left" as TextAlign,
  editingTextId: null as string | null,
  selectedObjectId: null as string | null,
  activeLayerId: null as string | null,
  referenceOverlay: null as { src: string; opacity: number; visible: boolean } | null,
  compareVariationId: null as string | null,
  hintsOpen: false,
  fitNonce: 0,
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
      symmetry: normalizeDocument(document).symmetry ?? defaultSymmetry(document.width, document.height),
      editingTextId: null,
      brushId: "marker",
      tool: "brush",
      selectionMask: null,
      customBrushes: loadCustomBrushes(),
      compareVariationId: null,
      hintsOpen: typeof window !== "undefined" && window.localStorage.getItem("threadform-hints-seen") !== "1",
    });
  },

  reset: () => set({ ...initialState }),

  setTool: (tool) =>
    set({
      tool,
      brushId: brushForDrawingTool(tool, get().brushId),
      selectedObjectId: tool === "select" ? get().selectedObjectId : null,
    }),
  setBrush: (brushId, tool = "brush") => {
    const custom = get().customBrushes.find((brush) => brush.id === brushId);
    const builtIn = brushId in BRUSHES ? BRUSHES[brushId as keyof typeof BRUSHES] : null;
    set({
      brushId,
      tool,
      selectedObjectId: null,
      brushSettings: custom ? { ...custom.settings } : builtIn ? { ...builtIn.settings } : get().brushSettings,
    });
  },
  setSecondaryColor: (color) => set({ secondaryColor: normalizeHex(color) ?? color }),
  setBrushSettings: (patch) => set({ brushSettings: { ...get().brushSettings, ...patch } }),
  setCustomBrushes: (customBrushes) => {
    saveCustomBrushes(customBrushes);
    set({ customBrushes });
  },
  setStrokeAssist: (strokeAssist) => set({ strokeAssist }),
  setStrokeAssistAmount: (strokeAssistAmount) => set({ strokeAssistAmount }),
  setFillKind: (fillKind) => set({ fillKind }),
  setFillTolerance: (fillTolerance) => set({ fillTolerance }),
  setFillSampleAll: (fillSampleAll) => set({ fillSampleAll }),
  setFillGapClose: (fillGapClose) => set({ fillGapClose }),
  setFabricAssetId: (fabricAssetId) => set({ fabricAssetId }),
  setMaskPaint: (maskPaint) => set({ maskPaint }),
  setLayerMask: (layerId, maskAssetId, enabled = true) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.maskAssetId = maskAssetId;
    layer.maskEnabled = Boolean(maskAssetId) && enabled;
    get().commitDocument(next);
  },
  setSelectionMask: (mask, combine) => {
    const { document, selectionMask, selectionCombine } = get();
    if (!document) {
      return;
    }
    if (!mask) {
      set({ selectionMask: null });
      return;
    }
    const next = combineMasks(selectionMask, mask, combine ?? selectionCombine);
    set({ selectionMask: maskHasPixels(next) ? next : null });
  },
  invertSelection: () => {
    const { document, selectionMask } = get();
    if (!document) {
      return;
    }
    if (!selectionMask) {
      const full = new Uint8Array(document.width * document.height);
      full.fill(1);
      set({ selectionMask: full });
      return;
    }
    set({ selectionMask: invertMask(selectionMask) });
  },
  selectAll: () => {
    const { document } = get();
    if (!document) {
      return;
    }
    const full = new Uint8Array(document.width * document.height);
    full.fill(1);
    set({ selectionMask: full });
  },
  clearSelection: () => set({ selectionMask: null }),
  requestFit: () => set({ fitNonce: get().fitNonce + 1 }),
  setSelectionCombine: (selectionCombine) => set({ selectionCombine }),
  setWandTolerance: (wandTolerance) => set({ wandTolerance }),
  setGuides: (patch, commit = true) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    next.guides = normalizeGuides({ ...normalizeGuides(document.guides, document.width, document.height), ...patch }, document.width, document.height);
    if (commit) {
      get().commitDocument(next);
      return;
    }
    set({ document: next, saveStatus: "unsaved" });
  },
  setGuideKind: (kind) => {
    const { document } = get();
    if (!document) {
      return;
    }
    get().setGuides({ kind, visible: kind !== "off" });
  },
  setMeasurements: (patch) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    next.measurements = { ...normalizeMeasurements(document.measurements, document.height), ...patch };
    get().commitDocument(next);
  },
  setLookNotes: (lookNotes) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    next.lookNotes = lookNotes;
    get().commitDocument(next);
  },
  resizeCanvas: (width, height, dpi) => {
    const { document } = get();
    if (!document) {
      return;
    }
    get().commitDocument(resizeDocument(document, width, height, dpi ?? document.dpi));
    set({ selectionMask: null });
  },
  cropCanvas: (x, y, width, height) => {
    const { document } = get();
    if (!document) {
      return;
    }
    get().commitDocument(cropDocument(document, x, y, width, height));
    set({ selectionMask: null });
  },
  setReferenceOverlay: (referenceOverlay) => set({ referenceOverlay }),
  setCompareVariationId: (compareVariationId) => set({ compareVariationId }),
  setHintsOpen: (hintsOpen) => {
    if (!hintsOpen && typeof window !== "undefined") {
      window.localStorage.setItem("threadform-hints-seen", "1");
    }
    set({ hintsOpen });
  },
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
  setSymmetry: (symmetry) => {
    const current = get().symmetry;
    const nextSymmetry = typeof symmetry === "string" ? { ...current, mode: symmetry } : { ...current, ...symmetry };
    const documentState = get().document;
    if (!documentState) {
      set({ symmetry: nextSymmetry });
      return;
    }
    const next = cloneDocument(documentState);
    next.symmetry = nextSymmetry;
    set({ symmetry: nextSymmetry, document: next, saveStatus: "unsaved" });
  },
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
    const stamped = {
      ...stroke,
      alphaLocked: Boolean(layer.alphaLocked),
      settings: stroke.settings ?? get().brushSettings,
    };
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

  setLayerBlend: (layerId, blendMode) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.blendMode = blendMode;
    get().commitDocument(next);
  },

  setLayerAdjustments: (layerId, patch) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.adjustments = { ...normalizeAdjustments(layer.adjustments), ...patch };
    get().commitDocument(next);
  },

  addLayerGroup: () => {
    const { document, activeLayerId } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const group = {
      id: createId(),
      name: `Group ${next.groups.length + 1}`,
      visible: true,
      locked: false,
      collapsed: false,
    };
    next.groups.push(group);
    const layer = next.layers.find((item) => item.id === activeLayerId);
    if (layer) {
      layer.groupId = group.id;
    }
    get().commitDocument(next);
  },

  assignLayerGroup: (layerId, groupId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const layer = next.layers.find((item) => item.id === layerId);
    if (!layer) {
      return;
    }
    layer.groupId = groupId;
    next.groups = next.groups.filter((group) => next.layers.some((item) => item.groupId === group.id));
    get().commitDocument(next);
  },

  toggleGroupCollapsed: (groupId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const group = next.groups.find((item) => item.id === groupId);
    if (!group) {
      return;
    }
    group.collapsed = !group.collapsed;
    get().commitDocument(next);
  },

  toggleGroupVisibility: (groupId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const group = next.groups.find((item) => item.id === groupId);
    if (!group) {
      return;
    }
    group.visible = !group.visible;
    for (const layer of next.layers) {
      if (layer.groupId === groupId) {
        layer.visible = group.visible;
      }
    }
    get().commitDocument(next);
  },

  toggleGroupLock: (groupId) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const group = next.groups.find((item) => item.id === groupId);
    if (!group) {
      return;
    }
    group.locked = !group.locked;
    for (const layer of next.layers) {
      if (layer.groupId === groupId) {
        layer.locked = group.locked;
      }
    }
    get().commitDocument(next);
  },

  renameLayerGroup: (groupId, name) => {
    const { document } = get();
    if (!document) {
      return;
    }
    const next = cloneDocument(document);
    const group = next.groups.find((item) => item.id === groupId);
    if (!group) {
      return;
    }
    group.name = name.trim() || group.name;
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
