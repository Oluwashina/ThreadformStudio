import { createId } from "@/lib/ids";
import type { ShapeObject, StrokeObject, StrokePoint, SymmetrySettings } from "@/types/studio";

export type SymmetryMode = SymmetrySettings["mode"];

export function defaultSymmetry(width: number, height: number): SymmetrySettings {
  return {
    mode: "off",
    originX: width / 2,
    originY: height / 2,
    angle: 0,
    sectors: 6,
  };
}

function rotateAround(
  point: StrokePoint,
  originX: number,
  originY: number,
  radians: number,
): StrokePoint {
  const dx = point.x - originX;
  const dy = point.y - originY;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {
    x: originX + dx * cos - dy * sin,
    y: originY + dx * sin + dy * cos,
    pressure: point.pressure,
  };
}

function reflectAcrossAngle(
  point: StrokePoint,
  originX: number,
  originY: number,
  angleDeg: number,
): StrokePoint {
  const radians = (angleDeg * Math.PI) / 180;
  const rotated = rotateAround(point, originX, originY, -radians);
  const mirrored = { ...rotated, y: originY - (rotated.y - originY) };
  return rotateAround(mirrored, originX, originY, radians);
}

export function mirrorPoint(
  point: StrokePoint,
  mode: Exclude<SymmetryMode, "off" | "radial" | "free">,
  width: number,
  height: number,
  originX = width / 2,
  originY = height / 2,
): StrokePoint {
  return {
    x: mode === "horizontal" ? point.x : originX * 2 - point.x,
    y: mode === "vertical" ? point.y : originY * 2 - point.y,
    pressure: point.pressure,
  };
}

export function mirroredPoints(
  points: StrokePoint[],
  symmetry: SymmetryMode | SymmetrySettings,
  width: number,
  height: number,
): StrokePoint[][] {
  const settings: SymmetrySettings =
    typeof symmetry === "string"
      ? { ...defaultSymmetry(width, height), mode: symmetry }
      : symmetry;
  if (settings.mode === "off" || points.length === 0) {
    return [];
  }

  if (settings.mode === "radial") {
    const sectors = Math.max(2, Math.min(16, Math.round(settings.sectors)));
    return Array.from({ length: sectors - 1 }, (_, index) =>
      points.map((point) =>
        rotateAround(point, settings.originX, settings.originY, ((index + 1) * Math.PI * 2) / sectors),
      ),
    );
  }

  if (settings.mode === "free") {
    return [points.map((point) => reflectAcrossAngle(point, settings.originX, settings.originY, settings.angle))];
  }

  if (settings.mode === "quad") {
    return [
      points.map((point) => mirrorPoint(point, "vertical", width, height, settings.originX, settings.originY)),
      points.map((point) => mirrorPoint(point, "horizontal", width, height, settings.originX, settings.originY)),
      points.map((point) =>
        mirrorPoint(
          mirrorPoint(point, "vertical", width, height, settings.originX, settings.originY),
          "horizontal",
          width,
          height,
          settings.originX,
          settings.originY,
        ),
      ),
    ];
  }

  return [
    points.map((point) =>
      mirrorPoint(point, settings.mode as "vertical" | "horizontal", width, height, settings.originX, settings.originY),
    ),
  ];
}

export function mirroredStrokes(
  stroke: StrokeObject,
  symmetry: SymmetryMode | SymmetrySettings,
  width: number,
  height: number,
): StrokeObject[] {
  return mirroredPoints(stroke.points, symmetry, width, height).map((points) => ({
    ...stroke,
    id: createId(),
    points,
  }));
}

function transformShapePoints(
  shape: ShapeObject,
  mapPoint: (point: StrokePoint) => StrokePoint,
): ShapeObject {
  if (shape.shape === "line") {
    const start = mapPoint({ x: shape.x, y: shape.y, pressure: 1 });
    const end = mapPoint({ x: shape.x + shape.width, y: shape.y + shape.height, pressure: 1 });
    return {
      ...shape,
      id: createId(),
      x: start.x,
      y: start.y,
      width: end.x - start.x,
      height: end.y - start.y,
    };
  }

  const corners = [
    mapPoint({ x: shape.x, y: shape.y, pressure: 1 }),
    mapPoint({ x: shape.x + shape.width, y: shape.y, pressure: 1 }),
    mapPoint({ x: shape.x, y: shape.y + shape.height, pressure: 1 }),
    mapPoint({ x: shape.x + shape.width, y: shape.y + shape.height, pressure: 1 }),
  ];
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  return {
    ...shape,
    id: createId(),
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

export function mirroredShapes(
  shape: ShapeObject,
  symmetry: SymmetryMode | SymmetrySettings,
  width: number,
  height: number,
): ShapeObject[] {
  const copies = mirroredPoints(
    [
      { x: shape.x, y: shape.y, pressure: 1 },
      { x: shape.x + shape.width, y: shape.y + shape.height, pressure: 1 },
    ],
    symmetry,
    width,
    height,
  );
  const settings: SymmetrySettings =
    typeof symmetry === "string" ? { ...defaultSymmetry(width, height), mode: symmetry } : symmetry;

  return copies.map((pair, index) => {
    if (settings.mode === "radial") {
      const radians = (((index + 1) * Math.PI * 2) / Math.max(2, settings.sectors));
      return transformShapePoints(shape, (point) => rotateAround(point, settings.originX, settings.originY, radians));
    }
    if (settings.mode === "free") {
      return transformShapePoints(shape, (point) =>
        reflectAcrossAngle(point, settings.originX, settings.originY, settings.angle),
      );
    }
    if (shape.shape === "line") {
      return {
        ...shape,
        id: createId(),
        x: pair[0].x,
        y: pair[0].y,
        width: pair[1].x - pair[0].x,
        height: pair[1].y - pair[0].y,
      };
    }
    return {
      ...shape,
      id: createId(),
      x: Math.min(pair[0].x, pair[1].x),
      y: Math.min(pair[0].y, pair[1].y),
      width: Math.abs(pair[1].x - pair[0].x) || shape.width,
      height: Math.abs(pair[1].y - pair[0].y) || shape.height,
      rotation: shape.rotation ? -shape.rotation : 0,
    };
  });
}

export function mirroredFillPoints(
  x: number,
  y: number,
  symmetry: SymmetryMode | SymmetrySettings,
  width: number,
  height: number,
): { x: number; y: number }[] {
  return mirroredPoints([{ x, y, pressure: 1 }], symmetry, width, height).map((points) => ({
    x: points[0].x,
    y: points[0].y,
  }));
}
