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
  return event.pressure > 0 ? event.pressure : 0.5;
}

function isStrokeTool(tool: string): tool is StrokeTool {
  return tool === "pencil" || tool === "brush" || tool === "pen" || tool === "eraser" || tool === "line";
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

  const [size, setSize] = useState({ width: 800, height: 600 });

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
        width: Math.max(320, Math.floor(entry.contentRect.width)),
        height: Math.max(320, Math.floor(entry.contentRect.height)),
      });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    registerStage(stageRef.current, artboardRef.current);
    return () => registerStage(null, null);
  }, [documentState, size]);


  useEffect(() => {
    if (!documentState) {
      return;
    }
    const fit = Math.min(
      (size.width - 80) / documentState.width,
      (size.height - 80) / documentState.height,
      1,
    );
    const nextZoom = Number.isFinite(fit) ? Math.max(0.1, fit) : 1;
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

  const artboardPoint = (): StrokePoint | null => {
    const stage = stageRef.current;
    const artboard = artboardRef.current;
    if (!stage || !artboard) {
      return null;
    }
    const pointer = stage.getPointerPosition();
    if (!pointer) {
      return null;
    }
    const transform = artboard.getAbsoluteTransform().copy().invert();
    const point = transform.point(pointer);
    return { x: point.x, y: point.y, pressure: 1 };
  };

  const activeLayerNode = (): Konva.Layer | null => {
    const stage = stageRef.current;
    const activeLayerId = useEditorStore.getState().activeLayerId;
    if (!stage || !activeLayerId) {
      return null;
    }
    return (stage.findOne(`#layer-${activeLayerId}`) as Konva.Layer | undefined) ?? null;
  };

  const handlePointerDown = (event: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = stageRef.current;
    if (!stage || !documentState) {
      return;
    }

    const native = event.evt;
    native.preventDefault();
    const currentTool = spacePanning ? "pan" : tool;

    if (currentTool === "pan" || native.button === 1) {
      panningRef.current = true;
      panOriginRef.current = {
        x: native.clientX,
        y: native.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    const point = artboardPoint();
    if (!point) {
      return;
    }
    point.pressure = pointerPressure(native);

    if (currentTool === "eyedropper") {
      const canvas = stage.toCanvas({ pixelRatio: 1 });
      const context = canvas.getContext("2d");
      const pointer = stage.getPointerPosition();
      if (context && pointer) {
        const pixel = context.getImageData(pointer.x, pointer.y, 1, 1).data;
        setColor(rgbToHex(pixel[0], pixel[1], pixel[2]));
        setTool("brush");
      }
      return;
    }

    if (currentTool === "select") {
      const clicked = event.target;
      if (clicked === stage || clicked.name() === "artboard-bg") {
        setSelectedObjectId(null);
      }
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

  const handlePointerMove = (event: Konva.KonvaEventObject<PointerEvent>) => {
    const native = event.evt;
    if (panningRef.current) {
      setPan({
        x: panOriginRef.current.panX + (native.clientX - panOriginRef.current.x),
        y: panOriginRef.current.panY + (native.clientY - panOriginRef.current.y),
      });
      return;
    }

    if (!drawingRef.current) {
      return;
    }

    const point = artboardPoint();
    if (!point) {
      return;
    }
    point.pressure = pointerPressure(native);

    if (liveLineRef.current) {
      const last = pointsRef.current[pointsRef.current.length - 1];
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.6) {
        return;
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
      return;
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
  };

  const handlePointerUp = () => {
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

  if (!documentState) {
    return <div ref={containerRef} className="h-full w-full bg-[#e8e0d4]" />;
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#e7dfd3]"
      style={{ touchAction: "none", cursor }}
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={(event) => {
          event.evt.preventDefault();
          const direction = event.evt.deltaY > 0 ? -1 : 1;
          const next = Math.min(4, Math.max(0.1, zoom + direction * 0.08));
          setZoom(next);
        }}
      >
        <Layer>
          <Rect x={0} y={0} width={size.width} height={size.height} fill="#e7dfd3" listening={false} />
          <Group ref={artboardRef} x={pan.x} y={pan.y} scaleX={zoom} scaleY={zoom}>
            {documentState.background !== "transparent" ? (
              <Rect
                name="artboard-bg"
                width={documentState.width}
                height={documentState.height}
                fill={documentState.background}
                shadowColor="rgba(28,25,23,0.18)"
                shadowBlur={24}
                shadowOffsetY={8}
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
              <Group x={pan.x} y={pan.y} scaleX={zoom} scaleY={zoom} clipX={0} clipY={0} clipWidth={documentState.width} clipHeight={documentState.height}>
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
