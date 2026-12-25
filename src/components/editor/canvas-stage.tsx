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
  Transformer,
} from "react-konva";
import Konva from "konva";
import { CanvasImage } from "@/components/editor/canvas-image";
import { LayerClipMask } from "@/components/editor/layer-clip-mask";
import { brushForTool } from "@/lib/canvas/brushes";
import { colorDropFill } from "@/lib/canvas/color-drop";
import { renderLayerMask } from "@/lib/canvas/layer-mask";
import { recognizeQuickShape, type QuickShape } from "@/lib/canvas/quick-shape";
import { canvasToPngBlob, smudgeAlongStroke } from "@/lib/canvas/smudge";
import { registerStage } from "@/lib/canvas/stage-registry";
import { drawVariableStroke, konvaRawContext, smoothStroke } from "@/lib/canvas/stroke-path";
import { rgbToHex } from "@/lib/color";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { ShapeObject, StrokeObject, StrokePoint, StrokeTool } from "@/types/studio";

function pointerPressure(event: PointerEvent, speed = 0): number {
  if (event.pointerType === "mouse") {
    const travel = Math.min(1, speed / 28);
    return 1 - travel * 0.72;
  }
  return event.pressure > 0 ? Math.min(1, event.pressure) : 0.55;
}

function isStrokeTool(tool: string): tool is StrokeTool {
  return tool === "pencil" || tool === "brush" || tool === "pen" || tool === "wash" || tool === "eraser" || tool === "line";
}

function drawQuickShape(
  ctx: CanvasRenderingContext2D,
  shape: QuickShape,
  color: string,
  strokeWidth: number,
  opacity: number,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.globalAlpha = opacity;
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

export function CanvasStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const artboardRef = useRef<Konva.Group>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const selectedNodeRef = useRef<Konva.Image | null>(null);
  const liveStrokeRef = useRef<Konva.Shape | null>(null);
  const liveShapeRef = useRef<Konva.Rect | Konva.Ellipse | Konva.Line | null>(null);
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
  const fittedKeyRef = useRef<string | null>(null);

  const documentState = useEditorStore((state) => state.document);
  const assets = useEditorStore((state) => state.assets);
  const tool = useEditorStore((state) => state.tool);
  const color = useEditorStore((state) => state.color);
  const strokeWidth = useEditorStore((state) => state.strokeWidth);
  const opacity = useEditorStore((state) => state.opacity);
  const streamline = useEditorStore((state) => state.streamline);
  const pressureSmoothing = useEditorStore((state) => state.pressureSmoothing);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const spacePanning = useEditorStore((state) => state.spacePanning);
  const addStroke = useEditorStore((state) => state.addStroke);
  const addShape = useEditorStore((state) => state.addShape);
  const replaceLayerObjects = useEditorStore((state) => state.replaceLayerObjects);
  const setNotice = useEditorStore((state) => state.setNotice);
  const updateObject = useEditorStore((state) => state.updateObject);
  const setSelectedObjectId = useEditorStore((state) => state.setSelectedObjectId);
  const setColor = useEditorStore((state) => state.setColor);
  const setTool = useEditorStore((state) => state.setTool);
  const setZoom = useEditorStore((state) => state.setZoom);
  const setPan = useEditorStore((state) => state.setPan);

  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !documentState) {
      return;
    }
    for (const layer of documentState.layers) {
      const node = stage.findOne(`#layer-${layer.id}`) as Konva.Layer | undefined;
      const canvas = node?.getCanvas()._canvas;
      if (canvas) {
        canvas.style.mixBlendMode = layer.blendMode === "multiply" ? "multiply" : "normal";
      }
    }
  }, [documentState, pan, size, zoom]);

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
    const fitKey = `${documentState.id}:${documentState.width}x${documentState.height}:${size.width}x${size.height}`;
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
  }, [documentState, setPan, setZoom, size.height, size.width]);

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
    pointsRef.current = smoothStroke(rawPointsRef.current, streamline, pressureSmoothing);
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
    if (currentTool === "eraser" || currentTool === "smudge" || currentTool === "line") {
      return;
    }
    holdTimerRef.current = window.setTimeout(() => {
      const shape = recognizeQuickShape(pointsRef.current);
      if (!shape) {
        return;
      }
      quickShapeRef.current = shape;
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
    smudgeAlongStroke(canvas, pointsRef.current, Math.max(6, strokeWidth * 1.4), opacity);
    smudgeImageRef.current?.getLayer()?.batchDraw();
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

    if (useEditorStore.getState().tool === "smudge") {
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
          smudgeAlongStroke(commit, strokePoints, radius, strength);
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
              kind: "smudge",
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
          color,
          strokeWidth,
          opacity,
          points:
            currentTool === "line" && points.length > 1
              ? [points[0], points[points.length - 1]]
              : points,
        };
        addStroke(stroke);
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
    finishStroke();
    const [a, b] = points;
    pinchRef.current = {
      distance: Math.max(1, distanceBetween(a, b)),
      zoom,
      panX: pan.x,
      panY: pan.y,
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container || !documentState) {
      return;
    }

    if (tool === "select" && !spacePanning && event.button !== 1) {
      return;
    }

    event.preventDefault();
    try {
      container.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers reject capture for unsupported pointer types.
    }
    if (event.pointerType === "mouse") {
      pointersRef.current.clear();
    }
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (event.pointerType !== "mouse" && pointersRef.current.size >= 2) {
      beginPinch();
      return;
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

    if (currentTool === "fill") {
      void (async () => {
        const store = useEditorStore.getState();
        if (!store.document || !store.project) {
          return;
        }
        const result = await colorDropFill(store.document, point.x, point.y, store.color, store.opacity);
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
          target.id,
        );
        store.setNotice(null);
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

    const layer = useEditorStore.getState().document?.layers.find(
      (item) => item.id === useEditorStore.getState().activeLayerId,
    );
    if (!layer || layer.locked || !layer.visible) {
      return;
    }

    if (currentTool === "smudge") {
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
          if (quickShapeRef.current) {
            drawQuickShape(raw, quickShapeRef.current, color, strokeWidth, opacity);
            return;
          }
          drawVariableStroke(
            raw,
            pointsRef.current,
            strokeWidth,
            currentTool === "eraser" ? "#000000" : color,
            currentTool === "eraser" ? 1 : opacity,
            currentTool === "eraser" ? "destination-out" : "source-over",
            currentTool === "eraser" ? "marker" : brushForTool(currentTool),
          );
        },
      });
      content.add(stroke);
      liveStrokeRef.current = stroke;
      content.getLayer()?.batchDraw();
      scheduleQuickShape();
      return;
    }

    if (currentTool === "rect" || currentTool === "ellipse" || currentTool === "line") {
      drawingRef.current = true;
      shapeStartRef.current = { x: point.x, y: point.y };
      const content = activeLayerContent();
      if (!content) {
        return;
      }
      if (currentTool === "rect") {
        const shape = new Konva.Rect({
          x: point.x,
          y: point.y,
          width: 0,
          height: 0,
          stroke: color,
          strokeWidth,
          opacity,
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

    if (pinchRef.current && pointersRef.current.size >= 2) {
      const points = [...pointersRef.current.values()];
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

      if (useEditorStore.getState().tool === "smudge") {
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
          liveShapeRef.current.points([start.x, start.y, point.x, point.y]);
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
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (activePointerRef.current !== event.pointerId) {
      return;
    }
    activePointerRef.current = null;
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
    return "crosshair";
  }, [spacePanning, tool]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Fashion illustration canvas"
      tabIndex={0}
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
          <Group ref={artboardRef} x={pan.x} y={pan.y} scaleX={zoom} scaleY={zoom}>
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
          </Group>
        </Layer>
        {documentState.layers.map((layer, index) =>
          layer.visible ? (
            <Layer
              key={layer.id}
              id={`layer-${layer.id}`}
              opacity={layer.opacity}
              listening={!layer.locked}
            >
              <Group
                name={`content-${layer.id}`}
                x={pan.x}
                y={pan.y}
                scaleX={zoom}
                scaleY={zoom}
                clipX={0}
                clipY={0}
                clipWidth={documentState.width}
                clipHeight={documentState.height}
              >
                {layer.objects.map((object) => {
                  if (object.type === "stroke") {
                    return <StrokeNode key={object.id} object={object} />;
                  }

                  if (object.type === "shape") {
                    return <ShapeNode key={object.id} object={object} />;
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
              </Group>
            </Layer>
          ) : null,
        )}
        <Layer>
          <Group x={pan.x} y={pan.y} scaleX={zoom} scaleY={zoom}>
            <Transformer
              ref={transformerRef}
              rotateEnabled
              enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
              boundBoxFunc={(oldBox, newBox) => (newBox.width < 24 || newBox.height < 24 ? oldBox : newBox)}
            />
          </Group>
        </Layer>
      </Stage>
      ) : null}
    </div>
  );
}

function StrokeNode({ object }: { object: StrokeObject }) {
  return (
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
          object.tool === "eraser" ? "marker" : brushForTool(object.tool),
        );
      }}
    />
  );
}

function ShapeNode({ object }: { object: ShapeObject }) {
  if (object.shape === "rect") {
    return (
      <Rect
        x={object.x}
        y={object.y}
        width={object.width}
        height={object.height}
        stroke={object.color}
        strokeWidth={object.strokeWidth}
        opacity={object.opacity}
        listening={false}
      />
    );
  }

  if (object.shape === "ellipse") {
    return (
      <Ellipse
        x={object.x + object.width / 2}
        y={object.y + object.height / 2}
        radiusX={Math.abs(object.width) / 2}
        radiusY={Math.abs(object.height) / 2}
        stroke={object.color}
        strokeWidth={object.strokeWidth}
        opacity={object.opacity}
        listening={false}
      />
    );
  }

  return (
    <Line
      points={[object.x, object.y, object.x + object.width, object.y + object.height]}
      stroke={object.color}
      strokeWidth={object.strokeWidth}
      opacity={object.opacity}
      listening={false}
    />
  );
}
