import type Konva from "konva";

let stage: Konva.Stage | null = null;
let artboard: Konva.Group | null = null;

export function registerStage(nextStage: Konva.Stage | null, nextArtboard: Konva.Group | null): void {
  stage = nextStage;
  artboard = nextArtboard;
}

export function getRegisteredStage(): Konva.Stage | null {
  return stage;
}

export function getRegisteredArtboard(): Konva.Group | null {
  return artboard;
}
