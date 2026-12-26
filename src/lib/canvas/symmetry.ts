import { createId } from "@/lib/ids";
import type { ShapeObject, StrokeObject, StrokePoint } from "@/types/studio";

export type SymmetryMode = "off" | "vertical" | "horizontal" | "quad";

export function mirrorPoint(
  point: StrokePoint,
  mode: Exclude<SymmetryMode, "off">,
  width: number,
  height: number,
): StrokePoint {
  return {
    x: mode === "horizontal" ? point.x : width - point.x,
    y: mode === "vertical" ? point.y : height - point.y,
    pressure: point.pressure,
  };
}

export function mirroredPoints(
  points: StrokePoint[],
  mode: SymmetryMode,
  width: number,
  height: number,
): StrokePoint[][] {
  if (mode === "off" || points.length === 0) {
    return [];
  }
  if (mode === "quad") {
    return [
      points.map((point) => mirrorPoint(point, "vertical", width, height)),
      points.map((point) => mirrorPoint(point, "horizontal", width, height)),
      points.map((point) =>
        mirrorPoint(mirrorPoint(point, "vertical", width, height), "horizontal", width, height),
      ),
    ];
  }
  return [points.map((point) => mirrorPoint(point, mode, width, height))];
}

export function mirroredStrokes(
  stroke: StrokeObject,
  mode: SymmetryMode,
  width: number,
  height: number,
): StrokeObject[] {
  return mirroredPoints(stroke.points, mode, width, height).map((points) => ({
    ...stroke,
    id: createId(),
    points,
  }));
}

function mirrorShapeOnce(
  shape: ShapeObject,
  mode: Exclude<SymmetryMode, "off" | "quad">,
  width: number,
  height: number,
): ShapeObject {
  if (shape.shape === "line") {
    const start = mirrorPoint({ x: shape.x, y: shape.y, pressure: 1 }, mode, width, height);
    const end = mirrorPoint(
      { x: shape.x + shape.width, y: shape.y + shape.height, pressure: 1 },
      mode,
      width,
      height,
    );
    return {
      ...shape,
      id: createId(),
      x: start.x,
      y: start.y,
      width: end.x - start.x,
      height: end.y - start.y,
    };
  }

  return {
    ...shape,
    id: createId(),
    x: mode === "vertical" ? width - shape.x - shape.width : shape.x,
    y: mode === "horizontal" ? height - shape.y - shape.height : shape.y,
    rotation: shape.rotation ? -shape.rotation : 0,
  };
}

export function mirroredShapes(
  shape: ShapeObject,
  mode: SymmetryMode,
  width: number,
  height: number,
): ShapeObject[] {
  if (mode === "off") {
    return [];
  }
  if (mode === "quad") {
    const vertical = mirrorShapeOnce(shape, "vertical", width, height);
    const horizontal = mirrorShapeOnce(shape, "horizontal", width, height);
    const both = mirrorShapeOnce(vertical, "horizontal", width, height);
    return [vertical, horizontal, both];
  }
  return [mirrorShapeOnce(shape, mode, width, height)];
}

export function mirroredFillPoints(
  x: number,
  y: number,
  mode: SymmetryMode,
  width: number,
  height: number,
): { x: number; y: number }[] {
  return mirroredPoints([{ x, y, pressure: 1 }], mode, width, height).map((points) => ({
    x: points[0].x,
    y: points[0].y,
  }));
}
