"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Ellipse,
  Group,
  Layer,
  Line,
  Rect,
  Stage,
  Transformer,
} from "react-konva";
import Konva from "konva";
import { CanvasImage } from "@/components/editor/canvas-image";
import { flattenStrokePoints, pressureWidth } from "@/lib/canvas/geometry";
import { registerStage } from "@/lib/canvas/stage-registry";
import { rgbToHex } from "@/lib/color";
import { createId } from "@/lib/ids";
import { useEditorStore } from "@/stores/editor-store";
import type { ShapeObject, StrokeObject, StrokePoint, StrokeTool } from "@/types/studio";

function pointerPressure(event: PointerEvent): number {
  if (event.pointerType === "mouse") {
    return 1;
  }
  return event.pressure > 0 ? event.pressure : 0.55;
}

function isStrokeTool(tool: string): tool is StrokeTool {
  return tool === "pencil" || tool === "brush" || tool === "pen" || tool === "eraser" || tool === "line";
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
  const liveLineRef = useRef<Konva.Line | null>(null);
  const liveShapeRef = useRef<Konva.Rect | Konva.Ellipse | Konva.Line | null>(null);
  const drawingRef = useRef(false);
  const pointsRef = useRef<StrokePoint[]>([]);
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
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const spacePanning = useEditorStore((state) => state.spacePanning);
  const addStroke = useEditorStore((state) => state.addStroke);
  const addShape = useEditorStore((state) => state.addShape);
  const updateObject = useEditorStore((state) => state.updateObject);
  const setSelectedObjectId = useEditorStore((state) => state.setSelectedObjectId);
  const setColor = useEditorStore((state) => state.setColor);
  const setTool = useEditorStore((state) => state.setTool);
  const setZoom = useEditorStore((state) => state.setZoom);
  const setPan = useEditorStore((state) => state.setPan);

  const [size, setSize] = useState({ width: 0, height: 0 });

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

  const finishStroke = () => {
    if (panningRef.current) {
      panningRef.current = false;
      return;
    }

    if (!drawingRef.current) {
      return;
    }
    drawingRef.current = false;

    if (liveLineRef.current) {
      const currentTool = useEditorStore.getState().tool;
      const points = pointsRef.current;
      liveLineRef.current.destroy();
      liveLineRef.current = null;
      if (points.length > 0 && isStrokeTool(currentTool)) {
        const stroke: StrokeObject = {
          id: createId(),
          type: "stroke",
          tool: currentTool,
          color,
          strokeWidth:
            currentTool === "pencil" ? Math.max(1, strokeWidth * 0.55) : strokeWidth,
          opacity,
          points:
            currentTool === "line" && points.length > 1
              ? [points[0], points[points.length - 1]]
              : points,
        };
        addStroke(stroke);
      }
      pointsRef.current = [];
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

    if (isStrokeTool(currentTool)) {
      drawingRef.current = true;
      pointsRef.current = [point];
      const konvaLayer = activeLayerNode();
      if (!konvaLayer) {
        return;
      }
      const width =
        currentTool === "brush" || currentTool === "eraser"
          ? pressureWidth(strokeWidth, point.pressure)
          : currentTool === "pencil"
            ? Math.max(1, strokeWidth * 0.55)
            : strokeWidth;
      const line = new Konva.Line({
        points: [point.x, point.y],
        stroke: currentTool === "eraser" ? "#000000" : color,
        strokeWidth: width,
        opacity: currentTool === "eraser" ? 1 : opacity,
        lineCap: "round",
        lineJoin: "round",
        tension: currentTool === "pen" ? 0.45 : currentTool === "pencil" ? 0.2 : 0.35,
        globalCompositeOperation: currentTool === "eraser" ? "destination-out" : "source-over",
        listening: false,
      });
      konvaLayer.add(line);
      liveLineRef.current = line;
      konvaLayer.batchDraw();
      return;
    }

    if (currentTool === "rect" || currentTool === "ellipse" || currentTool === "line") {
      drawingRef.current = true;
      shapeStartRef.current = { x: point.x, y: point.y };
      const konvaLayer = activeLayerNode();
      if (!konvaLayer) {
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
        konvaLayer.add(shape);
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
        konvaLayer.add(shape);
        liveShapeRef.current = shape;
      } else {
        const shape = new Konva.Line({
          points: [point.x, point.y, point.x, point.y],
          stroke: color,
          strokeWidth,
          opacity,
          listening: false,
        });
        konvaLayer.add(shape);
        liveShapeRef.current = shape;
      }
      konvaLayer.batchDraw();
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
      const point = clientToArtboard(sample.clientX, sample.clientY, pointerPressure(sample));
      if (!point) {
        continue;
      }

      if (liveLineRef.current) {
        const last = pointsRef.current[pointsRef.current.length - 1];
        if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.4) {
          continue;
        }
        pointsRef.current.push(point);
        const toolNow = useEditorStore.getState().tool;
        if (toolNow === "line") {
          const start = pointsRef.current[0];
          liveLineRef.current.points([start.x, start.y, point.x, point.y]);
        } else {
          liveLineRef.current.points(flattenStrokePoints(pointsRef.current));
          if (toolNow === "brush" || toolNow === "eraser") {
            liveLineRef.current.strokeWidth(pressureWidth(strokeWidth, point.pressure));
          }
        }
        liveLineRef.current.getLayer()?.batchDraw();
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
        {documentState.layers.map((layer) =>
          layer.visible ? (
            <Layer
              key={layer.id}
              id={`layer-${layer.id}`}
              opacity={layer.opacity}
              listening={!layer.locked}
            >
              <Group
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
                    const eraser = object.tool === "eraser";
                    return (
                      <Line
                        key={object.id}
                        points={
                          object.tool === "line" && object.points.length >= 2
                            ? [
                                object.points[0].x,
                                object.points[0].y,
                                object.points[object.points.length - 1].x,
                                object.points[object.points.length - 1].y,
                              ]
                            : flattenStrokePoints(object.points)
                        }
                        stroke={eraser ? "#000000" : object.color}
                        strokeWidth={object.strokeWidth}
                        opacity={eraser ? 1 : object.opacity}
                        lineCap="round"
                        lineJoin="round"
                        tension={object.tool === "pen" ? 0.45 : object.tool === "line" ? 0 : 0.3}
                        globalCompositeOperation={eraser ? "destination-out" : "source-over"}
                        listening={false}
                      />
                    );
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
