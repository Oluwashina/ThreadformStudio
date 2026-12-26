"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Ellipse,
  Group,
  Layer,
  Line,
  Rect,
  Shape,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import Konva from "konva";
import { CanvasImage } from "@/components/editor/canvas-image";
import { LayerClipMask } from "@/components/editor/layer-clip-mask";
import { LayerMaskApply } from "@/components/editor/layer-mask-apply";
import { layerFilterCss } from "@/lib/canvas/adjustments";
import { artboardView } from "@/lib/canvas/artboard-view";
import { brushForStroke, isBlendTool } from "@/lib/canvas/brushes";
import { colorDropFill, lassoFill } from "@/lib/canvas/color-drop";
import { hitGuideHandle, moveGuideHandle, type GuideHandle } from "@/lib/canvas/guide-handles";
import { snapStrokeToGuides } from "@/lib/canvas/guides";
import { liquifyAlongStroke } from "@/lib/canvas/liquify";
import { createWhiteMask, loadLayerMaskCanvas, paintMaskStroke, saveMaskCanvas } from "@/lib/canvas/layer-masks";
import {
  clipCanvasToSelection,
  fillPolygonMask,
  fillRectMask,
  magicWandMask,
  maskToCanvas,
} from "@/lib/canvas/selection";
import { beginRegionTransform } from "@/lib/canvas/region-transform";
import { sampleDocumentImage } from "@/lib/canvas/sample-canvas";
import { applyStrokeAssist } from "@/lib/canvas/stroke-helpers";
import { maskBlobToLayer, renderLayerMask } from "@/lib/canvas/layer-mask";
import {
  horizonLine,
  nearestVanishingPoint,
  perspectiveRays,
  snapLineToPerspective,
  snapStrokeToPerspective,
} from "@/lib/canvas/perspective";
import { recognizeQuickShape, type QuickShape } from "@/lib/canvas/quick-shape";
import { blurAlongStroke, canvasToPngBlob, clipCanvasToMask, sharpenAlongStroke, smudgeAlongStroke } from "@/lib/canvas/smudge";
import { registerStage } from "@/lib/canvas/stage-registry";
import { drawVariableStroke, konvaRawContext, smoothStroke } from "@/lib/canvas/stroke-path";
import { mirroredFillPoints, mirroredPoints, mirroredShapes } from "@/lib/canvas/symmetry";
import { rgbToHex } from "@/lib/color";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { ShapeObject, StrokeObject, StrokePoint, StrokeTool, TextObject } from "@/types/studio";

const TAP_MAX_MS = 320;
const TAP_MAX_MOVE = 14;

function measureTextBox(text: string, fontSize: number, fontFamily: string): { width: number; height: number } {
  const lines = text.split("\n");
  let width = Math.max(180, fontSize * 6);
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (context) {
      context.font = `${fontSize}px ${fontFamily}`;
      width = Math.max(width, ...lines.map((line) => context.measureText(line || " ").width + 16));
    }
  }
  return {
    width,
    height: Math.max(fontSize * 1.6, lines.length * fontSize * 1.3),
  };
}

function pointerPressure(event: PointerEvent, speed = 0): number {
  if (event.pointerType === "mouse") {
    const travel = Math.min(1, speed / 28);
    return 1 - travel * 0.72;
  }
  return event.pressure > 0 ? Math.min(1, event.pressure) : 0.55;
}

function isStrokeTool(tool: string): tool is StrokeTool {
  return (
    tool === "pencil" ||
    tool === "brush" ||
    tool === "pen" ||
    tool === "liner" ||
    tool === "charcoal" ||
    tool === "wash" ||
    tool === "eraser" ||
    tool === "line"
  );
}

function drawStrokeSet(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  strokeWidth: number,
  color: string,
  opacity: number,
  tool: string,
  alphaLocked: boolean,
) {
  const store = useEditorStore.getState();
  const documentState = store.document;
  const sets = [points];
  if (documentState) {
    sets.push(...mirroredPoints(points, store.symmetry, documentState.width, documentState.height));
  }
  for (const next of sets) {
    drawVariableStroke(
      ctx,
      next,
      strokeWidth,
      tool === "eraser" ? "#000000" : color,
      tool === "eraser" ? 1 : opacity,
      tool === "eraser" ? "destination-out" : "source-over",
      tool === "eraser"
        ? brushForStroke({ tool, brush: useEditorStore.getState().brushId })
        : useEditorStore.getState().brushId,
      alphaLocked,
      useEditorStore.getState().customBrushes,
      useEditorStore.getState().brushSettings,
    );
  }
}

function activeLayerAlphaLocked(): boolean {
  const store = useEditorStore.getState();
  return Boolean(store.document?.layers.find((item) => item.id === store.activeLayerId)?.alphaLocked);
}

function drawQuickShape(
  ctx: CanvasRenderingContext2D,
  shape: QuickShape,
  color: string,
  strokeWidth: number,
  opacity: number,
  alphaLocked = false,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = alphaLocked ? "source-atop" : "source-over";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (shape.kind === "line") {
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
  } else if (shape.kind === "rect") {
    ctx.rect(shape.x, shape.y, shape.width, shape.height);
  } else {
    ctx.ellipse(
      shape.x + shape.width / 2,
      shape.y + shape.height / 2,
      Math.abs(shape.width) / 2,
      Math.abs(shape.height) / 2,
      0,
      0,
      Math.PI * 2,
    );
  }
  ctx.stroke();
  ctx.restore();
}

function distanceBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function strokeBounds(object: StrokeObject): { x: number; y: number; width: number; height: number } {
  const pad = Math.max(8, object.strokeWidth);
  let minX = object.points[0]?.x ?? 0;
  let minY = object.points[0]?.y ?? 0;
  let maxX = minX;
  let maxY = minY;
  for (const point of object.points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(8, maxX - minX + pad * 2),
    height: Math.max(8, maxY - minY + pad * 2),
  };
}

export function CanvasStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const artboardRef = useRef<Konva.Group>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const selectedNodeRef = useRef<Konva.Node | null>(null);
  const liveStrokeRef = useRef<Konva.Shape | null>(null);
  const liveShapeRef = useRef<Konva.Rect | Konva.Ellipse | Konva.Line | null>(null);
  const liveMirrorShapesRef = useRef<Konva.Node[]>([]);
  const drawingRef = useRef(false);
  const rawPointsRef = useRef<StrokePoint[]>([]);
  const pointsRef = useRef<StrokePoint[]>([]);
  const lastSampleRef = useRef<{ x: number; y: number } | null>(null);
  const quickShapeRef = useRef<QuickShape | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const smudgeBaseRef = useRef<HTMLCanvasElement | null>(null);
  const smudgeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const smudgeImageRef = useRef<Konva.Image | null>(null);
  const smudgeReadyRef = useRef<Promise<HTMLCanvasElement | null> | null>(null);
  const smudgeSessionRef = useRef<{ base: HTMLCanvasElement | null } | null>(null);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const panningRef = useRef(false);
  const panOriginRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const activePointerRef = useRef<number | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ distance: number; zoom: number; panX: number; panY: number; midX: number; midY: number } | null>(
    null,
  );
  const gestureRef = useRef<{
    startedAt: number;
    maxFingers: number;
    startPoints: { x: number; y: number }[];
    moved: boolean;
    pinching: boolean;
  } | null>(null);
  const fittedKeyRef = useRef<string | null>(null);
  const selectionPointsRef = useRef<{ x: number; y: number }[]>([]);
  const selectionStartRef = useRef<{ x: number; y: number } | null>(null);
  const liveSelectionRef = useRef<Konva.Line | Konva.Rect | null>(null);
  const vanishingDragRef = useRef<number | null>(null);
  const horizonDragRef = useRef(false);
  const guideDragRef = useRef<{ handle: GuideHandle; previous: StrokePoint } | null>(null);
  const symmetryDragRef = useRef<"origin" | "angle" | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskImageRef = useRef<Konva.Image | null>(null);

  const documentState = useEditorStore((state) => state.document);
  const assets = useEditorStore((state) => state.assets);
  const tool = useEditorStore((state) => state.tool);
  const color = useEditorStore((state) => state.color);
  const strokeWidth = useEditorStore((state) => state.strokeWidth);
  const opacity = useEditorStore((state) => state.opacity);
  const streamline = useEditorStore((state) => state.streamline);
  const pressureSmoothing = useEditorStore((state) => state.pressureSmoothing);
  const zoom = useEditorStore((state) => state.zoom);
  const fitNonce = useEditorStore((state) => state.fitNonce);
  const pan = useEditorStore((state) => state.pan);
  const canvasFlipped = useEditorStore((state) => state.canvasFlipped);
  const symmetry = useEditorStore((state) => state.symmetry);
  const selectionMask = useEditorStore((state) => state.selectionMask);
  const guides = documentState?.guides;
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const editingTextId = useEditorStore((state) => state.editingTextId);
  const textSize = useEditorStore((state) => state.textSize);
  const textFont = useEditorStore((state) => state.textFont);
  const textAlign = useEditorStore((state) => state.textAlign);
  const spacePanning = useEditorStore((state) => state.spacePanning);
  const addStroke = useEditorStore((state) => state.addStroke);
  const addShape = useEditorStore((state) => state.addShape);
  const addText = useEditorStore((state) => state.addText);
  const setEditingTextId = useEditorStore((state) => state.setEditingTextId);
  const setPerspective = useEditorStore((state) => state.setPerspective);
  const replaceLayerObjects = useEditorStore((state) => state.replaceLayerObjects);
  const setNotice = useEditorStore((state) => state.setNotice);
  const updateObject = useEditorStore((state) => state.updateObject);
  const setSelectedObjectId = useEditorStore((state) => state.setSelectedObjectId);
  const setColor = useEditorStore((state) => state.setColor);
  const setTool = useEditorStore((state) => state.setTool);
  const setZoom = useEditorStore((state) => state.setZoom);
  const setPan = useEditorStore((state) => state.setPan);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const view = artboardView(pan, zoom, canvasFlipped, documentState?.width ?? 0);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !documentState) {
      return;
    }
    for (const layer of documentState.layers) {
      const node = stage.findOne(`#layer-${layer.id}`) as Konva.Layer | undefined;
      const canvas = node?.getCanvas()._canvas;
      if (canvas) {
        canvas.style.mixBlendMode = layer.blendMode === "normal" ? "normal" : layer.blendMode;
        canvas.style.filter = layerFilterCss(layer.id, layer.adjustments);
      }
    }
  }, [canvasFlipped, documentState, pan, size, zoom]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      setSize({
        width: Math.max(1, Math.floor(entry.contentRect.width)),
        height: Math.max(1, Math.floor(entry.contentRect.height)),
      });
    });
    observer.observe(node);
    const preventScroll = (event: WheelEvent) => event.preventDefault();
    node.addEventListener("wheel", preventScroll, { passive: false });
    return () => {
      observer.disconnect();
      node.removeEventListener("wheel", preventScroll);
    };
  }, []);

  useEffect(() => {
    registerStage(stageRef.current, artboardRef.current);
    return () => registerStage(null, null);
  }, [documentState, size]);

  useEffect(() => {
    if (!documentState || size.width < 2 || size.height < 2) {
      return;
    }
    const fitKey = `${documentState.id}:${documentState.width}x${documentState.height}:${size.width}x${size.height}:${fitNonce}`;
    if (fittedKeyRef.current === fitKey) {
      return;
    }
    fittedKeyRef.current = fitKey;
    const padding = size.width < 720 ? 28 : 72;
    const fit = Math.min(
      (size.width - padding) / documentState.width,
      (size.height - padding) / documentState.height,
      1,
    );
    const nextZoom = Number.isFinite(fit) ? Math.max(0.08, fit) : 1;
    setZoom(nextZoom);
    setPan({
      x: (size.width - documentState.width * nextZoom) / 2,
      y: (size.height - documentState.height * nextZoom) / 2,
    });
  }, [documentState, fitNonce, setPan, setZoom, size.height, size.width]);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) {
      return;
    }
    if (selectedNodeRef.current && tool === "select") {
      transformer.nodes([selectedNodeRef.current]);
    } else {
      transformer.nodes([]);
    }
    transformer.getLayer()?.batchDraw();
  }, [selectedObjectId, tool, documentState]);

  const clientToArtboard = (clientX: number, clientY: number, pressure: number): StrokePoint | null => {
    const container = containerRef.current;
    const artboard = artboardRef.current;
    if (!container || !artboard) {
      return null;
    }
    const rect = container.getBoundingClientRect();
    const stagePoint = { x: clientX - rect.left, y: clientY - rect.top };
    const transform = artboard.getAbsoluteTransform().copy().invert();
    const point = transform.point(stagePoint);
    return { x: point.x, y: point.y, pressure };
  };

  const activeLayerNode = (): Konva.Layer | null => {
    const stage = stageRef.current;
    const activeLayerId = useEditorStore.getState().activeLayerId;
    if (!stage || !activeLayerId) {
      return null;
    }
    return (stage.findOne(`#layer-${activeLayerId}`) as Konva.Layer | undefined) ?? null;
  };

  const activeLayerContent = (): Konva.Container | null => {
    const layer = activeLayerNode();
    const activeLayerId = useEditorStore.getState().activeLayerId;
    if (!layer || !activeLayerId) {
      return null;
    }
    return (layer.findOne(`.content-${activeLayerId}`) as Konva.Group | undefined) ?? layer;
  };

  const refreshStrokePoints = () => {
    const currentTool = useEditorStore.getState().tool;
    if (currentTool === "line") {
      pointsRef.current = rawPointsRef.current;
      return;
    }
    const store = useEditorStore.getState();
    const assisted = applyStrokeAssist(
      smoothStroke(rawPointsRef.current, streamline, pressureSmoothing),
      store.strokeAssist,
      store.strokeAssistAmount,
    );
    const documentState = store.document;
    const guided = documentState ? snapStrokeToGuides(assisted, documentState.guides) : assisted;
    pointsRef.current = documentState
      ? snapStrokeToPerspective(guided, documentState.perspective)
      : guided;
  };

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const scheduleQuickShape = () => {
    clearHoldTimer();
    const currentTool = useEditorStore.getState().tool;
    if (currentTool === "eraser" || isBlendTool(currentTool) || currentTool === "line") {
      return;
    }
    holdTimerRef.current = window.setTimeout(() => {
      const shape = recognizeQuickShape(pointsRef.current);
      if (!shape) {
        return;
      }
      if (shape.kind === "line") {
        const [start, end] = snapLineToPerspective(
          { x: shape.x1, y: shape.y1, pressure: 1 },
          { x: shape.x2, y: shape.y2, pressure: 1 },
          useEditorStore.getState().document?.perspective,
        );
        quickShapeRef.current = { kind: "line", x1: start.x, y1: start.y, x2: end.x, y2: end.y };
      } else {
        quickShapeRef.current = shape;
      }
      liveStrokeRef.current?.getLayer()?.batchDraw();
      setNotice(
        shape.kind === "line" ? "QuickShape · Line" : shape.kind === "rect" ? "QuickShape · Rectangle" : "QuickShape · Ellipse",
      );
    }, 480);
  };

  const refreshSmudgePreview = () => {
    const base = smudgeBaseRef.current;
    const canvas = smudgeCanvasRef.current;
    if (!base || !canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    const store = useEditorStore.getState();
    const applyBlend =
      store.tool === "blur"
        ? blurAlongStroke
        : store.tool === "sharpen"
          ? sharpenAlongStroke
          : store.tool === "liquify"
            ? liquifyAlongStroke
            : smudgeAlongStroke;
    applyBlend(canvas, pointsRef.current, Math.max(6, strokeWidth * 1.4), opacity);
    if (store.document) {
      for (const mirrored of mirroredPoints(pointsRef.current, store.symmetry, store.document.width, store.document.height)) {
        applyBlend(canvas, mirrored, Math.max(6, strokeWidth * 1.4), opacity);
      }
    }
    if (activeLayerAlphaLocked()) {
      clipCanvasToMask(canvas, base);
    }
    smudgeImageRef.current?.getLayer()?.batchDraw();
  };

  const cancelDrawing = () => {
    drawingRef.current = false;
    panningRef.current = false;
    clearHoldTimer();
    liveStrokeRef.current?.destroy();
    liveStrokeRef.current = null;
    liveShapeRef.current?.destroy();
    liveShapeRef.current = null;
    for (const node of liveMirrorShapesRef.current) {
      node.destroy();
    }
    liveMirrorShapesRef.current = [];
    shapeStartRef.current = null;
    rawPointsRef.current = [];
    pointsRef.current = [];
    lastSampleRef.current = null;
    quickShapeRef.current = null;
    smudgeImageRef.current?.destroy();
    smudgeImageRef.current = null;
    smudgeBaseRef.current = null;
    smudgeCanvasRef.current = null;
    smudgeReadyRef.current = null;
    smudgeSessionRef.current = null;
    const content = activeLayerContent();
    content?.getChildren().forEach((child) => child.show());
    content?.getLayer()?.batchDraw();
  };

  const finishStroke = () => {
    if (panningRef.current) {
      panningRef.current = false;
      return;
    }

    if (!drawingRef.current) {
      return;
    }
    drawingRef.current = false;
    clearHoldTimer();

    if (isBlendTool(useEditorStore.getState().tool) || useEditorStore.getState().tool === "liquify") {
      const layerId = useEditorStore.getState().activeLayerId;
      const project = useEditorStore.getState().project;
      const documentNow = useEditorStore.getState().document;
      const content = activeLayerContent();
      const readyPromise = smudgeReadyRef.current;
      const session = smudgeSessionRef.current;
      const previewCanvas = smudgeCanvasRef.current;
      const strokePoints = pointsRef.current.map((point) => ({ ...point }));
      const radius = Math.max(6, strokeWidth * 1.4);
      const strength = opacity;
      const alphaLocked = activeLayerAlphaLocked();
      void (async () => {
        try {
          const ready = readyPromise ? await readyPromise : previewCanvas;
          const source = session?.base ?? null;
          if (!ready || !source || !layerId || !project || !documentNow) {
            return;
          }
          const commit = document.createElement("canvas");
          commit.width = source.width;
          commit.height = source.height;
          const commitContext = commit.getContext("2d");
          if (!commitContext) {
            return;
          }
          commitContext.drawImage(source, 0, 0);
          const blendTool = useEditorStore.getState().tool;
          const applyBlend =
            blendTool === "blur"
              ? blurAlongStroke
              : blendTool === "sharpen"
                ? sharpenAlongStroke
                : blendTool === "liquify"
                  ? liquifyAlongStroke
                  : smudgeAlongStroke;
          applyBlend(commit, strokePoints, radius, strength);
          for (const mirrored of mirroredPoints(strokePoints, useEditorStore.getState().symmetry, documentNow.width, documentNow.height)) {
            applyBlend(commit, mirrored, radius, strength);
          }
          if (alphaLocked) {
            clipCanvasToMask(commit, source);
          }
          const selection = useEditorStore.getState().selectionMask;
          if (selection) {
            clipCanvasToSelection(commit, selection, documentNow.width, documentNow.height);
          }
          const blob = await canvasToPngBlob(commit);
          if (!blob) {
            return;
          }
          const asset = await getPersistence().saveAsset(
            {
              id: createId(),
              projectId: project.id,
              name: "Smudge",
              mimeType: "image/png",
              width: documentNow.width,
              height: documentNow.height,
              src: "",
              createdAt: nowIso(),
            },
            blob,
          );
          useEditorStore.getState().upsertAsset(asset);
          replaceLayerObjects(layerId, [
            {
              id: createId(),
              type: "image",
              assetId: asset.id,
              kind: blendTool === "liquify" ? "liquify" : "smudge",
              x: 0,
              y: 0,
              width: documentNow.width,
              height: documentNow.height,
              rotation: 0,
              opacity: 1,
              locked: false,
            },
          ]);
        } finally {
          smudgeImageRef.current?.destroy();
          smudgeImageRef.current = null;
          content?.getChildren().forEach((child) => child.show());
          content?.getLayer()?.batchDraw();
        }
      })();
      rawPointsRef.current = [];
      pointsRef.current = [];
      lastSampleRef.current = null;
      smudgeBaseRef.current = null;
      smudgeCanvasRef.current = null;
      smudgeReadyRef.current = null;
      smudgeSessionRef.current = null;
      return;
    }

    if (liveStrokeRef.current) {
      const currentTool = useEditorStore.getState().tool;
      refreshStrokePoints();
      const points = pointsRef.current;
      const snapped = quickShapeRef.current;
      liveStrokeRef.current.destroy();
      liveStrokeRef.current = null;
      if (snapped) {
        addShape({
          id: createId(),
          type: "shape",
          shape: snapped.kind === "line" ? "line" : snapped.kind,
          color,
          strokeWidth,
          opacity,
          x: snapped.kind === "line" ? snapped.x1 : snapped.x,
          y: snapped.kind === "line" ? snapped.y1 : snapped.y,
          width: snapped.kind === "line" ? snapped.x2 - snapped.x1 : snapped.width,
          height: snapped.kind === "line" ? snapped.y2 - snapped.y1 : snapped.height,
        });
      } else if (points.length > 0 && isStrokeTool(currentTool)) {
        const stroke: StrokeObject = {
          id: createId(),
          type: "stroke",
          tool: currentTool,
          brush: currentTool === "eraser" ? useEditorStore.getState().brushId : useEditorStore.getState().brushId,
          color,
          strokeWidth,
          opacity,
          points:
            currentTool === "line" && points.length > 1
              ? [points[0], points[points.length - 1]]
              : points,
          settings: useEditorStore.getState().brushSettings,
        };
        const store = useEditorStore.getState();
        if (store.selectionMask && store.document && store.project && store.activeLayerId) {
          void (async () => {
            const canvas = document.createElement("canvas");
            canvas.width = store.document!.width;
            canvas.height = store.document!.height;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              addStroke(stroke);
              return;
            }
            drawVariableStroke(
              ctx,
              stroke.points,
              stroke.strokeWidth,
              stroke.tool === "eraser" ? "#000000" : stroke.color,
              stroke.tool === "eraser" ? 1 : stroke.opacity,
              stroke.tool === "eraser" ? "destination-out" : "source-over",
              stroke.brush ?? "marker",
              false,
              store.customBrushes,
              stroke.settings,
            );
            clipCanvasToSelection(canvas, store.selectionMask!, store.document!.width, store.document!.height);
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
            if (!blob) {
              addStroke(stroke);
              return;
            }
            const asset = await getPersistence().saveAsset(
              {
                id: createId(),
                projectId: store.project!.id,
                name: "Masked stroke",
                mimeType: "image/png",
                width: canvas.width,
                height: canvas.height,
                src: "",
                createdAt: nowIso(),
              },
              blob,
            );
            store.upsertAsset(asset);
            store.addImage(
              {
                id: createId(),
                type: "image",
                assetId: asset.id,
                kind: "selection",
                x: 0,
                y: 0,
                width: canvas.width,
                height: canvas.height,
                rotation: 0,
                opacity: 1,
                locked: false,
              },
              store.activeLayerId ?? undefined,
            );
          })();
        } else {
          addStroke(stroke);
        }
      }
      rawPointsRef.current = [];
      pointsRef.current = [];
      lastSampleRef.current = null;
      quickShapeRef.current = null;
      return;
    }

    if (liveShapeRef.current && shapeStartRef.current) {
      const node = liveShapeRef.current;
      const start = shapeStartRef.current;
      node.destroy();
      liveShapeRef.current = null;
      for (const mirror of liveMirrorShapesRef.current) {
        mirror.destroy();
      }
      liveMirrorShapesRef.current = [];
      shapeStartRef.current = null;
      const currentTool = useEditorStore.getState().tool;
      if (currentTool === "rect" && node instanceof Konva.Rect) {
        addShape({
          id: createId(),
          type: "shape",
          shape: "rect",
          color,
          strokeWidth,
          opacity,
          x: node.x(),
          y: node.y(),
          width: node.width(),
          height: node.height(),
        });
      } else if (currentTool === "ellipse" && node instanceof Konva.Ellipse) {
        addShape({
          id: createId(),
          type: "shape",
          shape: "ellipse",
          color,
          strokeWidth,
          opacity,
          x: node.x() - node.radiusX(),
          y: node.y() - node.radiusY(),
          width: node.radiusX() * 2,
          height: node.radiusY() * 2,
        });
      } else if (currentTool === "line" && node instanceof Konva.Line) {
        const pts = node.points();
        addShape({
          id: createId(),
          type: "shape",
          shape: "line",
          color,
          strokeWidth,
          opacity,
          x: pts[0] ?? start.x,
          y: pts[1] ?? start.y,
          width: (pts[2] ?? start.x) - (pts[0] ?? start.x),
          height: (pts[3] ?? start.y) - (pts[1] ?? start.y),
        });
      }
    }
  };

  const beginPinch = () => {
    const points = [...pointersRef.current.values()];
    if (points.length < 2) {
      return;
    }
    const [a, b] = points;
    pinchRef.current = {
      distance: Math.max(1, distanceBetween(a, b)),
      zoom,
      panX: pan.x,
      panY: pan.y,
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
    if (gestureRef.current) {
      gestureRef.current.pinching = true;
      gestureRef.current.moved = true;
    }
  };

  const beginMultiTouch = () => {
    cancelDrawing();
    const points = [...pointersRef.current.values()].map((point) => ({ ...point }));
    const existing = gestureRef.current;
    gestureRef.current = {
      startedAt: existing?.startedAt ?? Date.now(),
      maxFingers: Math.max(existing?.maxFingers ?? 0, points.length),
      startPoints: existing?.startPoints ?? points,
      moved: existing?.moved ?? false,
      pinching: existing?.pinching ?? false,
    };
    pinchRef.current = null;
  };

  const completeTapGesture = () => {
    const gesture = gestureRef.current;
    if (!gesture || pointersRef.current.size >= 2) {
      return;
    }
    gestureRef.current = null;
    pinchRef.current = null;
    if (gesture.moved || gesture.pinching || Date.now() - gesture.startedAt > TAP_MAX_MS) {
      return;
    }
    const store = useEditorStore.getState();
    if (gesture.maxFingers >= 3) {
      store.redo();
      return;
    }
    if (gesture.maxFingers === 2) {
      store.undo();
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container || !documentState) {
      return;
    }

    if (event.pointerType === "mouse") {
      pointersRef.current.clear();
    }
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (event.pointerType !== "mouse" && pointersRef.current.size >= 2) {
      event.preventDefault();
      try {
        container.setPointerCapture(event.pointerId);
      } catch {
        // Some browsers reject capture for unsupported pointer types.
      }
      beginMultiTouch();
      return;
    }

    const perspective = useEditorStore.getState().document?.perspective;
    if (perspective && perspective.mode !== "off" && perspective.visible && !perspective.locked && !spacePanning) {
      const hit = clientToArtboard(event.clientX, event.clientY, 1);
      if (hit) {
        const index = nearestVanishingPoint(perspective, hit.x, hit.y, 22 / Math.max(zoom, 0.08));
        if (index >= 0) {
          event.preventDefault();
          vanishingDragRef.current = index;
          activePointerRef.current = event.pointerId;
          try {
            container.setPointerCapture(event.pointerId);
          } catch {
            // Some browsers reject capture for unsupported pointer types.
          }
          return;
        }
        if (tool === "select" && Math.abs(hit.y - perspective.horizonY) <= 16 / Math.max(zoom, 0.08)) {
          event.preventDefault();
          horizonDragRef.current = true;
          activePointerRef.current = event.pointerId;
          try {
            container.setPointerCapture(event.pointerId);
          } catch {
            // Some browsers reject capture for unsupported pointer types.
          }
          return;
        }
      }
    }

    if (tool === "select" && !spacePanning && event.button !== 1) {
      const hit = clientToArtboard(event.clientX, event.clientY, 1);
      const store = useEditorStore.getState();
      const threshold = 16 / Math.max(zoom, 0.08);
      if (hit && store.document) {
        const handle = hitGuideHandle(hit, store.document.guides, threshold);
        if (handle) {
          event.preventDefault();
          guideDragRef.current = { handle, previous: hit };
          activePointerRef.current = event.pointerId;
          try {
            container.setPointerCapture(event.pointerId);
          } catch {
            // Some browsers reject capture for unsupported pointer types.
          }
          return;
        }
        if (store.symmetry.mode !== "off") {
          if (Math.hypot(hit.x - store.symmetry.originX, hit.y - store.symmetry.originY) <= threshold) {
            event.preventDefault();
            symmetryDragRef.current = "origin";
            activePointerRef.current = event.pointerId;
            try {
              container.setPointerCapture(event.pointerId);
            } catch {
              // Some browsers reject capture for unsupported pointer types.
            }
            return;
          }
          if (store.symmetry.mode === "free" || store.symmetry.mode === "radial") {
            const angleX = store.symmetry.originX + Math.cos((store.symmetry.angle * Math.PI) / 180) * 48;
            const angleY = store.symmetry.originY + Math.sin((store.symmetry.angle * Math.PI) / 180) * 48;
            if (Math.hypot(hit.x - angleX, hit.y - angleY) <= threshold) {
              event.preventDefault();
              symmetryDragRef.current = "angle";
              activePointerRef.current = event.pointerId;
              try {
                container.setPointerCapture(event.pointerId);
              } catch {
                // Some browsers reject capture for unsupported pointer types.
              }
              return;
            }
          }
        }
      }
      return;
    }

    if (tool === "transform" && !spacePanning) {
      void beginRegionTransform();
      return;
    }

    event.preventDefault();
    try {
      container.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers reject capture for unsupported pointer types.
    }

    activePointerRef.current = event.pointerId;
    const currentTool = spacePanning || event.button === 1 ? "pan" : tool;

    if (currentTool === "pan") {
      panningRef.current = true;
      panOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    const point = clientToArtboard(event.clientX, event.clientY, pointerPressure(event.nativeEvent));
    if (!point) {
      return;
    }

    if (currentTool === "lasso" || currentTool === "select-rect" || currentTool === "lasso-fill") {
      drawingRef.current = true;
      selectionStartRef.current = { x: point.x, y: point.y };
      selectionPointsRef.current = [{ x: point.x, y: point.y }];
      const content = activeLayerContent();
      if (content) {
        if (currentTool === "select-rect") {
          const rect = new Konva.Rect({
            x: point.x,
            y: point.y,
            width: 0,
            height: 0,
            stroke: "#1c1917",
            dash: [6, 4],
            listening: false,
          });
          content.add(rect);
          liveSelectionRef.current = rect;
        } else {
          const line = new Konva.Line({
            points: [point.x, point.y],
            stroke: "#1c1917",
            dash: [6, 4],
            closed: currentTool === "lasso-fill",
            listening: false,
          });
          content.add(line);
          liveSelectionRef.current = line;
        }
        content.getLayer()?.batchDraw();
      }
      return;
    }

    if (currentTool === "wand") {
      void (async () => {
        const store = useEditorStore.getState();
        if (!store.document) {
          return;
        }
        const image = await sampleDocumentImage(store.document, store.assets, store.fillSampleAll, store.activeLayerId);
        if (!image) {
          return;
        }
        store.setSelectionMask(magicWandMask(image, point.x, point.y, store.wandTolerance));
      })();
      return;
    }

    if (currentTool === "fill") {
      void (async () => {
        const store = useEditorStore.getState();
        if (!store.document || !store.project) {
          return;
        }
        const fillPoints = [
          { x: point.x, y: point.y },
          ...mirroredFillPoints(point.x, point.y, store.symmetry, store.document.width, store.document.height),
        ];
        const fabricAsset = store.fabricAssetId ? store.assets[store.fabricAssetId] : null;
        const fabricImage = fabricAsset?.src
          ? await new Promise<HTMLImageElement | null>((resolve) => {
              const image = new Image();
              image.onload = () => resolve(image);
              image.onerror = () => resolve(null);
              image.src = fabricAsset.src;
            })
          : null;
        const result = await colorDropFill(
          store.document,
          fillPoints[0].x,
          fillPoints[0].y,
          store.color,
          store.opacity,
          {
            tolerance: store.fillTolerance,
            sampleAll: store.fillSampleAll,
            gapClose: store.fillGapClose,
            kind: store.fillKind,
            secondaryColor: store.secondaryColor,
            selection: store.selectionMask,
            fabric: fabricImage,
            fabricWidth: fabricAsset?.width,
            fabricHeight: fabricAsset?.height,
          },
          store.activeLayerId,
        );
        if ("error" in result) {
          store.setNotice(result.error);
          return;
        }
        const target =
          store.document.layers.find((item) => item.kind === "color" && item.visible && !item.locked) ??
          store.document.layers.find(
            (item) => item.id === store.activeLayerId && item.visible && !item.locked,
          );
        if (!target) {
          store.setNotice("Unlock a color layer before filling.");
          return;
        }
        let blob = result.blob;
        if (target.alphaLocked) {
          const masked = await maskBlobToLayer(
            result.blob,
            target,
            store.assets,
            store.document.width,
            store.document.height,
            result.x,
            result.y,
            result.width,
            result.height,
          );
          if (!masked) {
            store.setNotice("ColorDrop could not lock the fill to existing pixels.");
            return;
          }
          blob = masked;
        }
        const asset = await getPersistence().saveAsset(
          {
            id: createId(),
            projectId: store.project.id,
            name: "ColorDrop",
            mimeType: "image/png",
            width: result.width,
            height: result.height,
            src: "",
            createdAt: nowIso(),
          },
          blob,
        );
        store.upsertAsset(asset);
        store.addImage(
          {
            id: createId(),
            type: "image",
            assetId: asset.id,
            kind: "fill",
            x: result.x,
            y: result.y,
            width: result.width,
            height: result.height,
            rotation: 0,
            opacity: 1,
            locked: false,
          },
          target.id,
        );
        for (const extra of fillPoints.slice(1)) {
          const latest = useEditorStore.getState();
          if (!latest.document || !latest.project) {
            break;
          }
          const mirrored = await colorDropFill(
            latest.document,
            extra.x,
            extra.y,
            latest.color,
            latest.opacity,
            {
              tolerance: latest.fillTolerance,
              sampleAll: latest.fillSampleAll,
              gapClose: latest.fillGapClose,
              kind: latest.fillKind,
              secondaryColor: latest.secondaryColor,
              selection: latest.selectionMask,
              fabric: fabricImage,
              fabricWidth: fabricAsset?.width,
              fabricHeight: fabricAsset?.height,
            },
            latest.activeLayerId,
          );
          if ("error" in mirrored) {
            continue;
          }
          const mirroredAsset = await getPersistence().saveAsset(
            {
              id: createId(),
              projectId: latest.project.id,
              name: "ColorDrop",
              mimeType: "image/png",
              width: mirrored.width,
              height: mirrored.height,
              src: "",
              createdAt: nowIso(),
            },
            mirrored.blob,
          );
          latest.upsertAsset(mirroredAsset);
          latest.addImage(
            {
              id: createId(),
              type: "image",
              assetId: mirroredAsset.id,
              kind: "fill",
              x: mirrored.x,
              y: mirrored.y,
              width: mirrored.width,
              height: mirrored.height,
              rotation: 0,
              opacity: 1,
              locked: false,
            },
            target.id,
          );
        }
        store.setNotice(null);
      })();
      return;
    }

    if (currentTool === "mask") {
      const store = useEditorStore.getState();
      const active = store.document?.layers.find((item) => item.id === store.activeLayerId);
      const content = activeLayerContent();
      if (!active || !content || !store.document || active.locked) {
        store.setNotice("Unlock a layer before painting its mask.");
        return;
      }
      drawingRef.current = true;
      rawPointsRef.current = [point];
      void (async () => {
        const src = active.maskAssetId ? store.assets[active.maskAssetId]?.src : undefined;
        const canvas = src
          ? await loadLayerMaskCanvas(src, store.document!.width, store.document!.height)
          : createWhiteMask(store.document!.width, store.document!.height);
        maskCanvasRef.current = canvas;
        paintMaskStroke(canvas, [point], Math.max(4, store.strokeWidth), store.maskPaint === "reveal");
        const image = new Konva.Image({
          image: canvas,
          width: store.document?.width,
          height: store.document?.height,
          listening: false,
          globalCompositeOperation: "destination-in",
        });
        content.add(image);
        maskImageRef.current = image;
        content.getLayer()?.batchDraw();
      })();
      return;
    }

    if (currentTool === "eyedropper") {
      const stage = stageRef.current;
      if (!stage) {
        return;
      }
      const canvas = stage.toCanvas({ pixelRatio: 1 });
      const context = canvas.getContext("2d");
      const rect = container.getBoundingClientRect();
      if (context) {
        const pixel = context.getImageData(event.clientX - rect.left, event.clientY - rect.top, 1, 1).data;
        setColor(rgbToHex(pixel[0], pixel[1], pixel[2]));
        setTool("brush");
      }
      return;
    }

    if (currentTool === "select") {
      return;
    }

    if (currentTool === "text") {
      const store = useEditorStore.getState();
      const layer = store.document?.layers.find((item) => item.id === store.activeLayerId);
      if (!layer || layer.locked || !layer.visible) {
        store.setNotice("Unlock a layer before adding text.");
        return;
      }
      const existing = [...layer.objects].reverse().find((object) => {
        if (object.type !== "text") {
          return false;
        }
        return point.x >= object.x && point.x <= object.x + object.width && point.y >= object.y && point.y <= object.y + object.height;
      });
      if (existing && existing.type === "text") {
        store.setSelectedObjectId(existing.id);
        store.setEditingTextId(existing.id);
        store.setTool("select");
        return;
      }
      addText({
        id: createId(),
        type: "text",
        text: "Text",
        x: point.x,
        y: point.y,
        ...measureTextBox("Text", textSize, textFont),
        fontSize: textSize,
        fontFamily: textFont,
        align: textAlign,
        color,
        opacity,
      });
      return;
    }

    const layer = useEditorStore.getState().document?.layers.find(
      (item) => item.id === useEditorStore.getState().activeLayerId,
    );
    if (!layer || layer.locked || !layer.visible) {
      return;
    }

    if (isBlendTool(currentTool) || currentTool === "liquify") {
      drawingRef.current = true;
      lastSampleRef.current = { x: event.clientX, y: event.clientY };
      rawPointsRef.current = [point];
      refreshStrokePoints();
      const store = useEditorStore.getState();
      const active = store.document?.layers.find((item) => item.id === store.activeLayerId);
      const content = activeLayerContent();
      if (!active || !content || !store.document) {
        return;
      }
      content.getChildren().forEach((child) => child.hide());
      const session = { base: null as HTMLCanvasElement | null };
      smudgeSessionRef.current = session;
      smudgeReadyRef.current = renderLayerMask(
        { ...active, opacity: 1 },
        store.assets,
        store.document.width,
        store.document.height,
      ).then(
        (canvas) => {
          session.base = canvas;
          smudgeBaseRef.current = canvas;
          const working = document.createElement("canvas");
          working.width = canvas.width;
          working.height = canvas.height;
          working.getContext("2d")?.drawImage(canvas, 0, 0);
          smudgeCanvasRef.current = working;
          const image = new Konva.Image({
            image: working,
            width: store.document?.width,
            height: store.document?.height,
            listening: false,
          });
          content.add(image);
          smudgeImageRef.current = image;
          refreshSmudgePreview();
          return working;
        },
      );
      return;
    }

    if (isStrokeTool(currentTool)) {
      drawingRef.current = true;
      lastSampleRef.current = { x: event.clientX, y: event.clientY };
      rawPointsRef.current = [point];
      quickShapeRef.current = null;
      refreshStrokePoints();
      const content = activeLayerContent();
      if (!content) {
        return;
      }
      const stroke = new Konva.Shape({
        listening: false,
        sceneFunc: (context) => {
          const raw = konvaRawContext(context as unknown as { _context?: CanvasRenderingContext2D });
          if (!raw) {
            return;
          }
          const alphaLocked = activeLayerAlphaLocked();
          if (quickShapeRef.current) {
            drawQuickShape(raw, quickShapeRef.current, color, strokeWidth, opacity, alphaLocked);
            const documentState = useEditorStore.getState().document;
            if (documentState) {
              for (const mirrored of mirroredPoints(
                [
                  {
                    x: quickShapeRef.current.kind === "line" ? quickShapeRef.current.x1 : quickShapeRef.current.x,
                    y: quickShapeRef.current.kind === "line" ? quickShapeRef.current.y1 : quickShapeRef.current.y,
                    pressure: 1,
                  },
                  {
                    x:
                      quickShapeRef.current.kind === "line"
                        ? quickShapeRef.current.x2
                        : quickShapeRef.current.x + quickShapeRef.current.width,
                    y:
                      quickShapeRef.current.kind === "line"
                        ? quickShapeRef.current.y2
                        : quickShapeRef.current.y + quickShapeRef.current.height,
                    pressure: 1,
                  },
                ],
                useEditorStore.getState().symmetry,
                documentState.width,
                documentState.height,
              )) {
                const shape = quickShapeRef.current;
                if (shape.kind === "line") {
                  drawQuickShape(
                    raw,
                    { kind: "line", x1: mirrored[0].x, y1: mirrored[0].y, x2: mirrored[1].x, y2: mirrored[1].y },
                    color,
                    strokeWidth,
                    opacity,
                    alphaLocked,
                  );
                } else {
                  const x = Math.min(mirrored[0].x, mirrored[1].x);
                  const y = Math.min(mirrored[0].y, mirrored[1].y);
                  drawQuickShape(
                    raw,
                    {
                      kind: shape.kind,
                      x,
                      y,
                      width: Math.abs(mirrored[1].x - mirrored[0].x),
                      height: Math.abs(mirrored[1].y - mirrored[0].y),
                    },
                    color,
                    strokeWidth,
                    opacity,
                    alphaLocked,
                  );
                }
              }
            }
            return;
          }
          drawStrokeSet(raw, pointsRef.current, strokeWidth, color, opacity, currentTool, alphaLocked);
        },
      });
      content.add(stroke);
      liveStrokeRef.current = stroke;
      content.getLayer()?.batchDraw();
      scheduleQuickShape();
      return;
    }

    if (currentTool === "rect" || currentTool === "ellipse") {
      drawingRef.current = true;
      shapeStartRef.current = { x: point.x, y: point.y };
      const content = activeLayerContent();
      if (!content) {
        return;
      }
      const composite = layer.alphaLocked ? "source-atop" : "source-over";
      if (currentTool === "rect") {
        const shape = new Konva.Rect({
          x: point.x,
          y: point.y,
          width: 0,
          height: 0,
          stroke: color,
          strokeWidth,
          opacity,
          globalCompositeOperation: composite,
          listening: false,
        });
        content.add(shape);
        liveShapeRef.current = shape;
      } else if (currentTool === "ellipse") {
        const shape = new Konva.Ellipse({
          x: point.x,
          y: point.y,
          radiusX: 0,
          radiusY: 0,
          stroke: color,
          strokeWidth,
          opacity,
          globalCompositeOperation: composite,
          listening: false,
        });
        content.add(shape);
        liveShapeRef.current = shape;
      } else {
        const shape = new Konva.Line({
          points: [point.x, point.y, point.x, point.y],
          stroke: color,
          strokeWidth,
          opacity,
          globalCompositeOperation: composite,
          listening: false,
        });
        content.add(shape);
        liveShapeRef.current = shape;
      }
      content.getLayer()?.batchDraw();
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    if (event.pointerType !== "mouse" && pointersRef.current.size >= 2) {
      const points = [...pointersRef.current.values()];
      const gesture = gestureRef.current;
      if (gesture) {
        const movedFar = points.some((point, index) => {
          const start = gesture.startPoints[index] ?? gesture.startPoints[0];
          return start ? distanceBetween(point, start) > TAP_MAX_MOVE : false;
        });
        if (movedFar) {
          gesture.moved = true;
        }
        if (points.length >= 2) {
          const distance = distanceBetween(points[0], points[1]);
          const startDistance =
            gesture.startPoints.length >= 2 ? distanceBetween(gesture.startPoints[0], gesture.startPoints[1]) : distance;
          if (Math.abs(distance - startDistance) > TAP_MAX_MOVE) {
            gesture.moved = true;
          }
        }
        if (gesture.moved && !pinchRef.current) {
          beginPinch();
        }
      }

      if (pinchRef.current && pointersRef.current.size >= 2) {
        const [a, b] = points;
        const nextDistance = Math.max(1, distanceBetween(a, b));
        const nextZoom = Math.min(4, Math.max(0.08, pinchRef.current.zoom * (nextDistance / pinchRef.current.distance)));
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const container = containerRef.current;
        if (!container) {
          return;
        }
        const rect = container.getBoundingClientRect();
        const localMidX = midX - rect.left;
        const localMidY = midY - rect.top;
        const startMidX = pinchRef.current.midX - rect.left;
        const startMidY = pinchRef.current.midY - rect.top;
        const scale = nextZoom / pinchRef.current.zoom;
        setZoom(nextZoom);
        setPan({
          x: localMidX - (startMidX - pinchRef.current.panX) * scale,
          y: localMidY - (startMidY - pinchRef.current.panY) * scale,
        });
      }
      return;
    }

    if (activePointerRef.current !== event.pointerId) {
      return;
    }

    if (panningRef.current) {
      setPan({
        x: panOriginRef.current.panX + (event.clientX - panOriginRef.current.x),
        y: panOriginRef.current.panY + (event.clientY - panOriginRef.current.y),
      });
      return;
    }

    if (vanishingDragRef.current !== null) {
      const hit = clientToArtboard(event.clientX, event.clientY, 1);
      const documentNow = useEditorStore.getState().document;
      if (hit && documentNow?.perspective) {
        const vanishingPoints = documentNow.perspective.vanishingPoints.map((point, index) =>
          index === vanishingDragRef.current ? { x: hit.x, y: hit.y } : point,
        );
        const horizonY =
          documentNow.perspective.mode === "3" ? documentNow.perspective.horizonY : hit.y;
        setPerspective({ vanishingPoints, horizonY }, false);
      }
      return;
    }

    if (guideDragRef.current) {
      const hit = clientToArtboard(event.clientX, event.clientY, 1);
      const documentNow = useEditorStore.getState().document;
      if (hit && documentNow?.guides) {
        const next = moveGuideHandle(documentNow.guides, guideDragRef.current.handle, hit, guideDragRef.current.previous);
        useEditorStore.getState().setGuides(next, false);
        guideDragRef.current = { handle: guideDragRef.current.handle, previous: hit };
      }
      return;
    }

    if (symmetryDragRef.current) {
      const hit = clientToArtboard(event.clientX, event.clientY, 1);
      const store = useEditorStore.getState();
      if (hit) {
        if (symmetryDragRef.current === "origin") {
          store.setSymmetry({ originX: hit.x, originY: hit.y });
        } else {
          const angle = (Math.atan2(hit.y - store.symmetry.originY, hit.x - store.symmetry.originX) * 180) / Math.PI;
          store.setSymmetry({ angle });
        }
      }
      return;
    }

    if (maskCanvasRef.current && drawingRef.current && useEditorStore.getState().tool === "mask") {
      const point = clientToArtboard(event.clientX, event.clientY, 1);
      if (point) {
        const last = rawPointsRef.current[rawPointsRef.current.length - 1] ?? point;
        paintMaskStroke(
          maskCanvasRef.current,
          [last, point],
          Math.max(4, useEditorStore.getState().strokeWidth),
          useEditorStore.getState().maskPaint === "reveal",
        );
        rawPointsRef.current.push(point);
        maskImageRef.current?.getLayer()?.batchDraw();
      }
      return;
    }

    if (horizonDragRef.current) {
      const hit = clientToArtboard(event.clientX, event.clientY, 1);
      const documentNow = useEditorStore.getState().document;
      if (hit && documentNow?.perspective) {
        const horizonY = hit.y;
        const vanishingPoints = documentNow.perspective.vanishingPoints.map((point, index) =>
          documentNow.perspective?.mode === "3" && index === 2 ? point : { ...point, y: horizonY },
        );
        setPerspective({ vanishingPoints, horizonY }, false);
      }
      return;
    }

    if (liveSelectionRef.current && selectionStartRef.current) {
      const point = clientToArtboard(event.clientX, event.clientY, 1);
      if (!point) {
        return;
      }
      if (liveSelectionRef.current instanceof Konva.Rect) {
        const start = selectionStartRef.current;
        liveSelectionRef.current.setAttrs({
          x: Math.min(start.x, point.x),
          y: Math.min(start.y, point.y),
          width: Math.abs(point.x - start.x),
          height: Math.abs(point.y - start.y),
        });
      } else {
        selectionPointsRef.current.push({ x: point.x, y: point.y });
        liveSelectionRef.current.points(selectionPointsRef.current.flatMap((item) => [item.x, item.y]));
      }
      liveSelectionRef.current.getLayer()?.batchDraw();
      return;
    }

    if (!drawingRef.current) {
      return;
    }

    const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const samples = coalesced.length > 0 ? coalesced : [event.nativeEvent];
    for (const sample of samples) {
      const previous = lastSampleRef.current;
      const speed = previous ? Math.hypot(sample.clientX - previous.x, sample.clientY - previous.y) : 0;
      lastSampleRef.current = { x: sample.clientX, y: sample.clientY };
      const point = clientToArtboard(sample.clientX, sample.clientY, pointerPressure(sample, speed));
      if (!point) {
        continue;
      }

      if (isBlendTool(useEditorStore.getState().tool) || useEditorStore.getState().tool === "liquify") {
        const last = rawPointsRef.current[rawPointsRef.current.length - 1];
        if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.4) {
          continue;
        }
        rawPointsRef.current.push(point);
        refreshStrokePoints();
        refreshSmudgePreview();
        continue;
      }

      if (liveStrokeRef.current) {
        const last = rawPointsRef.current[rawPointsRef.current.length - 1];
        if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.4) {
          continue;
        }
        if (!quickShapeRef.current) {
          rawPointsRef.current.push(point);
          refreshStrokePoints();
          scheduleQuickShape();
        }
        liveStrokeRef.current.getLayer()?.batchDraw();
        continue;
      }

      if (liveShapeRef.current && shapeStartRef.current) {
        const start = shapeStartRef.current;
        const width = point.x - start.x;
        const height = point.y - start.y;
        if (liveShapeRef.current instanceof Konva.Rect) {
          liveShapeRef.current.setAttrs({
            x: width < 0 ? point.x : start.x,
            y: height < 0 ? point.y : start.y,
            width: Math.abs(width),
            height: Math.abs(height),
          });
        } else if (liveShapeRef.current instanceof Konva.Ellipse) {
          liveShapeRef.current.setAttrs({
            x: start.x + width / 2,
            y: start.y + height / 2,
            radiusX: Math.abs(width) / 2,
            radiusY: Math.abs(height) / 2,
          });
        } else {
          const [snappedStart, snappedEnd] = snapLineToPerspective(
            { x: start.x, y: start.y, pressure: 1 },
            point,
            useEditorStore.getState().document?.perspective,
          );
          liveShapeRef.current.points([snappedStart.x, snappedStart.y, snappedEnd.x, snappedEnd.y]);
        }
        const content = liveShapeRef.current.getParent();
        const documentState = useEditorStore.getState().document;
        const store = useEditorStore.getState();
        for (const mirror of liveMirrorShapesRef.current) {
          mirror.destroy();
        }
        liveMirrorShapesRef.current = [];
        if (content && documentState && store.symmetry.mode !== "off") {
          const live = liveShapeRef.current;
          const currentTool = store.tool;
          const shape: ShapeObject = {
            id: "live",
            type: "shape",
            shape: currentTool === "ellipse" ? "ellipse" : currentTool === "line" ? "line" : "rect",
            color,
            strokeWidth,
            opacity,
            x:
              live instanceof Konva.Ellipse
                ? live.x() - live.radiusX()
                : live instanceof Konva.Line
                  ? live.points()[0]
                  : live.x(),
            y:
              live instanceof Konva.Ellipse
                ? live.y() - live.radiusY()
                : live instanceof Konva.Line
                  ? live.points()[1]
                  : live.y(),
            width:
              live instanceof Konva.Ellipse
                ? live.radiusX() * 2
                : live instanceof Konva.Line
                  ? live.points()[2] - live.points()[0]
                  : live.width(),
            height:
              live instanceof Konva.Ellipse
                ? live.radiusY() * 2
                : live instanceof Konva.Line
                  ? live.points()[3] - live.points()[1]
                  : live.height(),
          };
          for (const mirrored of mirroredShapes(shape, store.symmetry, documentState.width, documentState.height)) {
            if (mirrored.shape === "rect") {
              const preview = new Konva.Rect({
                x: mirrored.x,
                y: mirrored.y,
                width: mirrored.width,
                height: mirrored.height,
                stroke: color,
                strokeWidth,
                opacity,
                listening: false,
              });
              content.add(preview);
              liveMirrorShapesRef.current.push(preview);
            } else if (mirrored.shape === "ellipse") {
              const preview = new Konva.Ellipse({
                x: mirrored.x + mirrored.width / 2,
                y: mirrored.y + mirrored.height / 2,
                radiusX: Math.abs(mirrored.width) / 2,
                radiusY: Math.abs(mirrored.height) / 2,
                stroke: color,
                strokeWidth,
                opacity,
                listening: false,
              });
              content.add(preview);
              liveMirrorShapesRef.current.push(preview);
            } else {
              const preview = new Konva.Line({
                points: [mirrored.x, mirrored.y, mirrored.x + mirrored.width, mirrored.y + mirrored.height],
                stroke: color,
                strokeWidth,
                opacity,
                listening: false,
              });
              content.add(preview);
              liveMirrorShapesRef.current.push(preview);
            }
          }
        }
        liveShapeRef.current.getLayer()?.batchDraw();
      }
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (container?.hasPointerCapture(event.pointerId)) {
      container.releasePointerCapture(event.pointerId);
    }
    pointersRef.current.delete(event.pointerId);
    if (event.pointerType === "mouse") {
      pointersRef.current.clear();
    }
    completeTapGesture();
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (activePointerRef.current !== event.pointerId) {
      return;
    }
    activePointerRef.current = null;
    if (vanishingDragRef.current !== null || horizonDragRef.current) {
      vanishingDragRef.current = null;
      horizonDragRef.current = false;
      const documentNow = useEditorStore.getState().document;
      if (documentNow?.perspective) {
        setPerspective(documentNow.perspective, true);
      }
      return;
    }
    if (guideDragRef.current) {
      guideDragRef.current = null;
      const documentNow = useEditorStore.getState().document;
      if (documentNow?.guides) {
        useEditorStore.getState().setGuides(documentNow.guides, true);
      }
      return;
    }
    if (symmetryDragRef.current) {
      symmetryDragRef.current = null;
      const documentNow = useEditorStore.getState().document;
      if (documentNow) {
        useEditorStore.getState().commitDocument(documentNow);
      }
      return;
    }
    if (maskCanvasRef.current && useEditorStore.getState().tool === "mask") {
      const canvas = maskCanvasRef.current;
      drawingRef.current = false;
      maskCanvasRef.current = null;
      maskImageRef.current?.destroy();
      maskImageRef.current = null;
      void saveMaskCanvas(canvas, "Layer mask").then((asset) => {
        const store = useEditorStore.getState();
        if (store.activeLayerId) {
          store.setLayerMask(store.activeLayerId, asset.id, true);
        }
      });
      return;
    }
    if (liveSelectionRef.current && documentState) {
      const store = useEditorStore.getState();
      const node = liveSelectionRef.current;
      node.destroy();
      liveSelectionRef.current = null;
      drawingRef.current = false;
      if (store.tool === "select-rect" && selectionStartRef.current) {
        const start = selectionStartRef.current;
        const end = clientToArtboard(event.clientX, event.clientY, 1) ?? start;
        store.setSelectionMask(fillRectMask(documentState.width, documentState.height, start.x, start.y, end.x - start.x, end.y - start.y));
      } else if (store.tool === "lasso") {
        store.setSelectionMask(fillPolygonMask(documentState.width, documentState.height, selectionPointsRef.current));
      } else if (store.tool === "lasso-fill" && store.project) {
        void (async () => {
          const fabricAsset = store.fabricAssetId ? store.assets[store.fabricAssetId] : null;
          const fabricImage = fabricAsset?.src
            ? await new Promise<HTMLImageElement | null>((resolve) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = () => resolve(null);
                image.src = fabricAsset.src;
              })
            : null;
          const result = await lassoFill(
            documentState.width,
            documentState.height,
            selectionPointsRef.current,
            store.color,
            store.opacity,
            store.selectionMask,
            {
              kind: store.fillKind,
              secondaryColor: store.secondaryColor,
              fabric: fabricImage,
              fabricWidth: fabricAsset?.width,
              fabricHeight: fabricAsset?.height,
            },
          );
          if ("error" in result) {
            store.setNotice(result.error);
            return;
          }
          const asset = await getPersistence().saveAsset(
            {
              id: createId(),
              projectId: store.project!.id,
              name: "Lasso fill",
              mimeType: "image/png",
              width: result.width,
              height: result.height,
              src: "",
              createdAt: nowIso(),
            },
            result.blob,
          );
          store.upsertAsset(asset);
          store.addImage(
            {
              id: createId(),
              type: "image",
              assetId: asset.id,
              kind: "fill",
              x: result.x,
              y: result.y,
              width: result.width,
              height: result.height,
              rotation: 0,
              opacity: 1,
              locked: false,
            },
            store.activeLayerId ?? undefined,
          );
        })();
      }
      selectionPointsRef.current = [];
      selectionStartRef.current = null;
      return;
    }
    finishStroke();
  };

  const cursor = useMemo(() => {
    if (spacePanning || tool === "pan") {
      return "grab";
    }
    if (tool === "select") {
      return "default";
    }
    if (tool === "eyedropper") {
      return "copy";
    }
    if (tool === "fill") {
      return "cell";
    }
    if (tool === "text") {
      return "text";
    }
    return "crosshair";
  }, [spacePanning, tool]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Fashion illustration canvas"
      tabIndex={0}
      data-tour="studio-canvas"
      className="relative h-full w-full overflow-hidden bg-[#e6ddd0]"
      style={{
        touchAction: "none",
        cursor,
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      onWheel={(event) => {
        event.preventDefault();
        const direction = event.deltaY > 0 ? -1 : 1;
        const next = Math.min(4, Math.max(0.08, zoom + direction * 0.08));
        setZoom(next);
      }}
    >
      {documentState && size.width >= 2 && size.height >= 2 ? (
      <Stage ref={stageRef} width={size.width} height={size.height} listening={tool === "select"}>
        <Layer>
          <Rect x={0} y={0} width={size.width} height={size.height} fill="#e6ddd0" listening={false} />
          <Group ref={artboardRef} x={view.x} y={view.y} scaleX={view.scaleX} scaleY={view.scaleY}>
            {documentState.background !== "transparent" ? (
              <Rect
                name="artboard-bg"
                width={documentState.width}
                height={documentState.height}
                fill={documentState.background}
                shadowColor="rgba(28,25,23,0.16)"
                shadowBlur={28}
                shadowOffsetY={10}
              />
            ) : (
              <Rect
                name="artboard-bg"
                width={documentState.width}
                height={documentState.height}
                fill="#ffffff"
                opacity={0.35}
              />
            )}
            {symmetry.mode === "vertical" || symmetry.mode === "quad" ? (
              <Line
                name="studio-guide"
                points={[symmetry.originX, 0, symmetry.originX, documentState.height]}
                stroke="#8a8178"
                strokeWidth={1}
                dash={[8, 8]}
                listening={false}
              />
            ) : null}
            {symmetry.mode === "horizontal" || symmetry.mode === "quad" ? (
              <Line
                name="studio-guide"
                points={[0, symmetry.originY, documentState.width, symmetry.originY]}
                stroke="#8a8178"
                strokeWidth={1}
                dash={[8, 8]}
                listening={false}
              />
            ) : null}
            {symmetry.mode === "free" || symmetry.mode === "radial" ? (
              <Line
                name="studio-guide"
                points={[
                  symmetry.originX - Math.cos((symmetry.angle * Math.PI) / 180) * documentState.width,
                  symmetry.originY - Math.sin((symmetry.angle * Math.PI) / 180) * documentState.width,
                  symmetry.originX + Math.cos((symmetry.angle * Math.PI) / 180) * documentState.width,
                  symmetry.originY + Math.sin((symmetry.angle * Math.PI) / 180) * documentState.width,
                ]}
                stroke="#8a8178"
                strokeWidth={1}
                dash={[8, 8]}
                listening={false}
              />
            ) : null}
            {symmetry.mode !== "off" ? (
              <Rect
                name="studio-guide"
                x={symmetry.originX - 7}
                y={symmetry.originY - 7}
                width={14}
                height={14}
                fill="#1c1917"
                stroke="#fbf7f1"
                strokeWidth={2}
                listening={false}
              />
            ) : null}
            {symmetry.mode === "free" || symmetry.mode === "radial" ? (
              <Rect
                name="studio-guide"
                x={symmetry.originX + Math.cos((symmetry.angle * Math.PI) / 180) * 48 - 6}
                y={symmetry.originY + Math.sin((symmetry.angle * Math.PI) / 180) * 48 - 6}
                width={12}
                height={12}
                fill="#8a8178"
                listening={false}
              />
            ) : null}
            {guides && guides.kind !== "off" && guides.visible ? (
              guides.kind === "ruler" ? (
                <Line
                  name="studio-guide"
                  points={[guides.ruler.x1, guides.ruler.y1, guides.ruler.x2, guides.ruler.y2]}
                  stroke="#1c1917"
                  strokeWidth={1.5}
                  listening={false}
                />
              ) : guides.kind === "ellipse" ? (
                <Ellipse
                  name="studio-guide"
                  x={guides.ellipse.cx}
                  y={guides.ellipse.cy}
                  radiusX={guides.ellipse.rx}
                  radiusY={guides.ellipse.ry}
                  rotation={guides.ellipse.rotation}
                  stroke="#1c1917"
                  strokeWidth={1.5}
                  listening={false}
                />
              ) : (
                <Line
                  name="studio-guide"
                  points={[guides.curve.x1, guides.curve.y1, guides.curve.cx, guides.curve.cy, guides.curve.x2, guides.curve.y2]}
                  stroke="#1c1917"
                  strokeWidth={1.5}
                  tension={0.45}
                  listening={false}
                />
              )
            ) : null}
            {guides && guides.kind !== "off" && guides.visible && !guides.locked
              ? (
                  guides.kind === "ruler"
                    ? [
                        [guides.ruler.x1, guides.ruler.y1],
                        [guides.ruler.x2, guides.ruler.y2],
                      ]
                    : guides.kind === "ellipse"
                      ? [
                          [guides.ellipse.cx, guides.ellipse.cy],
                          [guides.ellipse.cx + guides.ellipse.rx, guides.ellipse.cy],
                          [guides.ellipse.cx, guides.ellipse.cy + guides.ellipse.ry],
                        ]
                      : [
                          [guides.curve.x1, guides.curve.y1],
                          [guides.curve.cx, guides.curve.cy],
                          [guides.curve.x2, guides.curve.y2],
                        ]
                ).map(([x, y], index) => (
                  <Rect
                    key={`guide-handle-${index}`}
                    name="studio-guide"
                    x={x - 6}
                    y={y - 6}
                    width={12}
                    height={12}
                    fill="#fbf7f1"
                    stroke="#1c1917"
                    strokeWidth={1.5}
                    listening={false}
                  />
                ))
              : null}
            {documentState.measurements?.visible
              ? (
                  [
                    ["Bust", documentState.measurements.bust],
                    ["Waist", documentState.measurements.waist],
                    ["Hip", documentState.measurements.hip],
                    ["Hem", documentState.measurements.hem],
                  ] as const
                ).map(([label, y]) => (
                  <Line
                    key={label}
                    name="studio-guide"
                    points={[0, y, documentState.width, y]}
                    stroke="#8a8178"
                    strokeWidth={1}
                    dash={[4, 6]}
                    listening={false}
                  />
                ))
              : null}
            {documentState.perspective && documentState.perspective.mode !== "off" && documentState.perspective.visible
              ? perspectiveRays(documentState.perspective, documentState.width, documentState.height).map((points, index) => (
                  <Line
                    key={`perspective-${index}`}
                    name="studio-guide"
                    points={points}
                    stroke="#8a8178"
                    strokeWidth={1}
                    opacity={0.55}
                    listening={false}
                  />
                ))
              : null}
            {documentState.perspective && horizonLine(documentState.perspective, documentState.width) ? (
              <Line
                name="studio-guide"
                points={horizonLine(documentState.perspective, documentState.width) ?? []}
                stroke="#1c1917"
                strokeWidth={1.5}
                dash={[10, 6]}
                opacity={0.7}
                listening={false}
              />
            ) : null}
            {documentState.perspective && documentState.perspective.mode !== "off" && documentState.perspective.visible
              ? documentState.perspective.vanishingPoints.map((point, index) => (
                  <Rect
                    key={`vp-${index}`}
                    name="studio-guide"
                    x={point.x - 8}
                    y={point.y - 8}
                    width={16}
                    height={16}
                    fill="#1c1917"
                    stroke="#fbf7f1"
                    strokeWidth={2}
                    listening={false}
                  />
                ))
              : null}
          </Group>
        </Layer>
        {documentState.layers.map((layer, index) => {
          const group = documentState.groups.find((item) => item.id === layer.groupId);
          return layer.visible && group?.visible !== false ? (
            <Layer
              key={layer.id}
              id={`layer-${layer.id}`}
              opacity={layer.opacity}
              listening={!layer.locked}
            >
              <Group
                name={`content-${layer.id}`}
                x={view.x}
                y={view.y}
                scaleX={view.scaleX}
                scaleY={view.scaleY}
                clipX={0}
                clipY={0}
                clipWidth={documentState.width}
                clipHeight={documentState.height}
              >
                {layer.objects.map((object) => {
                  if (object.type === "stroke") {
                    return (
                      <StrokeNode
                        key={object.id}
                        object={object}
                        listening={tool === "select" && !layer.locked}
                        onSelect={() => setSelectedObjectId(object.id)}
                        onChange={(patch) => updateObject(object.id, patch)}
                        nodeRef={(node) => {
                          if (selectedObjectId === object.id) {
                            selectedNodeRef.current = node;
                          }
                        }}
                      />
                    );
                  }

                  if (object.type === "text") {
                    return (
                      <TextNode
                        key={object.id}
                        object={object}
                        listening={tool === "select" && !layer.locked}
                        hidden={editingTextId === object.id}
                        onSelect={() => setSelectedObjectId(object.id)}
                        onEdit={() => {
                          setSelectedObjectId(object.id);
                          setEditingTextId(object.id);
                        }}
                        onChange={(patch) => updateObject(object.id, patch)}
                        nodeRef={(node) => {
                          if (selectedObjectId === object.id) {
                            selectedNodeRef.current = node;
                          }
                        }}
                      />
                    );
                  }

                  if (object.type === "shape") {
                    return (
                      <ShapeNode
                        key={object.id}
                        object={object}
                        listening={tool === "select" && !layer.locked}
                        onSelect={() => setSelectedObjectId(object.id)}
                        onChange={(patch) => updateObject(object.id, patch)}
                        nodeRef={(node) => {
                          if (selectedObjectId === object.id) {
                            selectedNodeRef.current = node;
                          }
                        }}
                      />
                    );
                  }

                  return (
                    <CanvasImage
                      key={object.id}
                      object={object}
                      src={assets[object.assetId]?.src}
                      listening={tool === "select" && !layer.locked}
                      onSelect={() => setSelectedObjectId(object.id)}
                      onChange={(patch) => updateObject(object.id, patch)}
                      nodeRef={(node) => {
                        if (selectedObjectId === object.id) {
                          selectedNodeRef.current = node;
                        }
                      }}
                    />
                  );
                })}
                {layer.clipped && index > 0 ? (
                  <LayerClipMask
                    source={documentState.layers[index - 1]}
                    assets={assets}
                    width={documentState.width}
                    height={documentState.height}
                  />
                ) : null}
                {layer.maskEnabled && layer.maskAssetId ? (
                  <LayerMaskApply
                    src={assets[layer.maskAssetId]?.src}
                    width={documentState.width}
                    height={documentState.height}
                  />
                ) : null}
              </Group>
            </Layer>
          ) : null;
        })}
        <Layer listening={false}>
          <Group x={view.x} y={view.y} scaleX={view.scaleX} scaleY={view.scaleY}>
            {selectionMask && documentState ? (
              <SelectionOverlay mask={selectionMask} width={documentState.width} height={documentState.height} />
            ) : null}
          </Group>
        </Layer>
        <Layer>
          <Group x={view.x} y={view.y} scaleX={view.scaleX} scaleY={view.scaleY}>
            <Transformer
              ref={transformerRef}
              rotateEnabled
              enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
              boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)}
            />
          </Group>
        </Layer>
      </Stage>
      ) : null}
      {documentState && editingTextId
        ? (() => {
            const editing = documentState.layers
              .flatMap((layer) => layer.objects)
              .find((object): object is TextObject => object.type === "text" && object.id === editingTextId);
            if (!editing) {
              return null;
            }
            const left = canvasFlipped
              ? view.x - (editing.x + editing.width) * zoom
              : view.x + editing.x * zoom;
            const top = view.y + editing.y * zoom;
            return (
              <textarea
                autoFocus
                aria-label="Canvas text"
                defaultValue={editing.text}
                className="absolute z-20 resize-none border border-[#1c1917] bg-[#fbf7f1]/95 p-1 text-[#1c1917] outline-none"
                style={{
                  left,
                  top,
                  width: Math.max(80, editing.width * zoom),
                  height: Math.max(36, editing.height * zoom),
                  fontSize: editing.fontSize * zoom,
                  fontFamily: editing.fontFamily,
                  textAlign: editing.align,
                  color: editing.color,
                }}
                onPointerDown={(event) => event.stopPropagation()}
                onBlur={(event) => {
                  const next = event.currentTarget.value.trim() || "Text";
                  const box = measureTextBox(next, editing.fontSize, editing.fontFamily);
                  updateObject(editing.id, {
                    text: next,
                    width: Math.max(editing.width, box.width),
                    height: Math.max(editing.height, box.height),
                  });
                  setEditingTextId(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape" || ((event.metaKey || event.ctrlKey) && event.key === "Enter")) {
                    event.currentTarget.blur();
                  }
                }}
              />
            );
          })()
        : null}
    </div>
  );
}

function SelectionOverlay({
  mask,
  width,
  height,
}: {
  mask: Uint8Array;
  width: number;
  height: number;
}) {
  const canvas = useMemo(() => maskToCanvas(mask, width, height), [mask, width, height]);
  return <CanvasImageLike canvas={canvas} width={width} height={height} />;
}

function CanvasImageLike({
  canvas,
  width,
  height,
}: {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}) {
  return (
    <Shape
      listening={false}
      sceneFunc={(context) => {
        const raw = konvaRawContext(context as unknown as { _context?: CanvasRenderingContext2D });
        raw?.drawImage(canvas, 0, 0, width, height);
      }}
    />
  );
}

function StrokeNode({
  object,
  listening,
  onSelect,
  onChange,
  nodeRef,
}: {
  object: StrokeObject;
  listening: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<StrokeObject>) => void;
  nodeRef?: (node: Konva.Group | null) => void;
}) {
  const bounds = strokeBounds(object);

  const bakeTransform = (group: Konva.Group) => {
    const transform = group.getTransform();
    const scale = (Math.abs(group.scaleX()) + Math.abs(group.scaleY())) / 2;
    onChange({
      points: object.points.map((point) => {
        const next = transform.point({ x: point.x, y: point.y });
        return { ...point, x: next.x, y: next.y };
      }),
      strokeWidth: Math.max(1, object.strokeWidth * (Number.isFinite(scale) ? scale : 1)),
    });
    group.position({ x: 0, y: 0 });
    group.scale({ x: 1, y: 1 });
    group.rotation(0);
  };

  return (
    <Group
      id={object.id}
      draggable={listening}
      listening={listening}
      ref={nodeRef}
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={(event) => bakeTransform(event.currentTarget as Konva.Group)}
      onTransformEnd={(event) => bakeTransform(event.currentTarget as Konva.Group)}
    >
      <Rect
        x={bounds.x}
        y={bounds.y}
        width={bounds.width}
        height={bounds.height}
        fill="rgba(0,0,0,0.001)"
        listening={listening}
      />
      <Shape
        listening={false}
        sceneFunc={(context) => {
          const raw = konvaRawContext(context as unknown as { _context?: CanvasRenderingContext2D });
          if (!raw) {
            return;
          }
          drawVariableStroke(
            raw,
            object.points,
            object.strokeWidth,
            object.tool === "eraser" ? "#000000" : object.color,
            object.tool === "eraser" ? 1 : object.opacity,
            object.tool === "eraser" ? "destination-out" : "source-over",
            object.brush ?? brushForStroke(object),
            Boolean(object.alphaLocked),
            useEditorStore.getState().customBrushes,
            object.settings,
          );
        }}
        hitFunc={(context, shape) => {
          context.beginPath();
          if (object.points.length === 0) {
            return;
          }
          context.moveTo(object.points[0].x, object.points[0].y);
          for (let index = 1; index < object.points.length; index += 1) {
            context.lineTo(object.points[index].x, object.points[index].y);
          }
          context.lineWidth = Math.max(12, object.strokeWidth + 8);
          context.strokeShape(shape);
        }}
      />
    </Group>
  );
}

function ShapeNode({
  object,
  listening,
  onSelect,
  onChange,
  nodeRef,
}: {
  object: ShapeObject;
  listening: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<ShapeObject>) => void;
  nodeRef?: (node: Konva.Node | null) => void;
}) {
  const composite = object.alphaLocked ? "source-atop" : "source-over";
  const shared = {
    id: object.id,
    stroke: object.color,
    strokeWidth: object.strokeWidth,
    opacity: object.opacity,
    rotation: object.rotation ?? 0,
    globalCompositeOperation: composite as GlobalCompositeOperation,
    draggable: listening,
    listening,
    onClick: onSelect,
    onTap: onSelect,
  };

  if (object.shape === "rect") {
    return (
      <Rect
        {...shared}
        x={object.x}
        y={object.y}
        width={object.width}
        height={object.height}
        ref={nodeRef}
        onDragEnd={(event) => {
          onChange({ x: event.target.x(), y: event.target.y() });
        }}
        onTransformEnd={(event) => {
          const node = event.target;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            width: Math.max(8, node.width() * scaleX),
            height: Math.max(8, node.height() * scaleY),
          });
        }}
      />
    );
  }

  if (object.shape === "ellipse") {
    return (
      <Ellipse
        {...shared}
        x={object.x + object.width / 2}
        y={object.y + object.height / 2}
        radiusX={Math.abs(object.width) / 2}
        radiusY={Math.abs(object.height) / 2}
        ref={nodeRef}
        onDragEnd={(event) => {
          onChange({
            x: event.target.x() - object.width / 2,
            y: event.target.y() - object.height / 2,
          });
        }}
        onTransformEnd={(event) => {
          const node = event.target as Konva.Ellipse;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          const width = Math.max(8, node.radiusX() * 2 * scaleX);
          const height = Math.max(8, node.radiusY() * 2 * scaleY);
          node.radiusX(width / 2);
          node.radiusY(height / 2);
          onChange({
            x: node.x() - width / 2,
            y: node.y() - height / 2,
            rotation: node.rotation(),
            width,
            height,
          });
        }}
      />
    );
  }

  return (
    <Line
      {...shared}
      points={[object.x, object.y, object.x + object.width, object.y + object.height]}
      hitStrokeWidth={Math.max(12, object.strokeWidth + 8)}
      ref={nodeRef}
      onDragEnd={(event) => {
        const node = event.target as Konva.Line;
        onChange({
          x: object.x + node.x(),
          y: object.y + node.y(),
        });
        node.position({ x: 0, y: 0 });
      }}
      onTransformEnd={(event) => {
        const node = event.target as Konva.Line;
        const transform = node.getTransform();
        const points = node.points();
        const start = transform.point({ x: points[0] ?? object.x, y: points[1] ?? object.y });
        const end = transform.point({
          x: points[2] ?? object.x + object.width,
          y: points[3] ?? object.y + object.height,
        });
        node.position({ x: 0, y: 0 });
        node.scale({ x: 1, y: 1 });
        node.rotation(0);
        onChange({
          x: start.x,
          y: start.y,
          width: end.x - start.x,
          height: end.y - start.y,
        rotation: 0,
      });
    }}
  />
  );
}

function TextNode({
  object,
  listening,
  hidden,
  onSelect,
  onEdit,
  onChange,
  nodeRef,
}: {
  object: TextObject;
  listening: boolean;
  hidden: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onChange: (patch: Partial<TextObject>) => void;
  nodeRef?: (node: Konva.Text | null) => void;
}) {
  return (
    <Text
      id={object.id}
      text={object.text}
      x={object.x}
      y={object.y}
      width={object.width}
      height={object.height}
      fontSize={object.fontSize}
      fontFamily={object.fontFamily}
      align={object.align}
      fill={object.color}
      opacity={hidden ? 0 : object.opacity}
      rotation={object.rotation ?? 0}
      draggable={listening}
      listening={listening}
      ref={nodeRef}
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={onEdit}
      onDblTap={onEdit}
      onDragEnd={(event) => {
        onChange({ x: event.target.x(), y: event.target.y() });
      }}
      onTransformEnd={(event) => {
        const node = event.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        onChange({
          x: node.x(),
          y: node.y(),
          rotation: node.rotation(),
          width: Math.max(40, object.width * scaleX),
          height: Math.max(24, object.height * scaleY),
          fontSize: Math.max(10, object.fontSize * ((Math.abs(scaleX) + Math.abs(scaleY)) / 2)),
        });
      }}
    />
  );
}
