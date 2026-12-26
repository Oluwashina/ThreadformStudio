import { getRegisteredArtboard, getRegisteredStage } from "@/lib/canvas/stage-registry";
import { downloadDataUrl } from "@/lib/export/png";
import { exportCanvasJpg } from "@/lib/export/jpg";
import { canvasToPdf, downloadBlob } from "@/lib/export/pdf";
import { useEditorStore } from "@/stores/editor-store";

function withHiddenGuides<T>(hideGuides: boolean, run: () => T): T {
  const stage = getRegisteredStage();
  if (!stage || !hideGuides) {
    return run();
  }
  const guides = stage.find(".studio-guide");
  const transformers = stage.find("Transformer");
  guides.forEach((node) => node.hide());
  transformers.forEach((node) => node.hide());
  stage.batchDraw();
  try {
    return run();
  } finally {
    guides.forEach((node) => node.show());
    transformers.forEach((node) => node.show());
    stage.batchDraw();
  }
}

export function captureArtworkCanvas(pixelRatio: number, options?: { hideGuides?: boolean }): HTMLCanvasElement {
  const stage = getRegisteredStage();
  const artboard = getRegisteredArtboard();
  const documentState = useEditorStore.getState().document;
  if (!stage || !artboard || !documentState) {
    throw new Error("Canvas is not ready to export.");
  }

  return withHiddenGuides(Boolean(options?.hideGuides), () => {
    const rect = artboard.getClientRect({ skipShadow: true, skipStroke: true });
    const source = stage.toCanvas({
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      pixelRatio,
    });
    if (!useEditorStore.getState().canvasFlipped) {
      return source;
    }

    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext("2d");
    if (!context) {
      return source;
    }
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(source, 0, 0);
    return canvas;
  });
}

function captureArtwork(pixelRatio: number): string {
  return captureArtworkCanvas(pixelRatio, { hideGuides: true }).toDataURL("image/png");
}

export function exportArtworkPng(filename: string): string {
  const documentState = useEditorStore.getState().document;
  const artboard = getRegisteredArtboard();
  if (!documentState || !artboard) {
    throw new Error("Canvas is not ready to export.");
  }

  const rect = artboard.getClientRect({ skipShadow: true, skipStroke: true });
  const dataUrl = captureArtwork(documentState.width / rect.width);
  downloadDataUrl(dataUrl, filename);
  return dataUrl;
}

export function exportArtworkJpg(filename: string): string {
  const documentState = useEditorStore.getState().document;
  const artboard = getRegisteredArtboard();
  if (!documentState || !artboard) {
    throw new Error("Canvas is not ready to export.");
  }
  const rect = artboard.getClientRect({ skipShadow: true, skipStroke: true });
  const canvas = captureArtworkCanvas(documentState.width / rect.width, { hideGuides: true });
  return exportCanvasJpg(canvas, filename);
}

export function exportArtworkPdf(filename: string): void {
  const documentState = useEditorStore.getState().document;
  const artboard = getRegisteredArtboard();
  if (!documentState || !artboard) {
    throw new Error("Canvas is not ready to export.");
  }
  const rect = artboard.getClientRect({ skipShadow: true, skipStroke: true });
  const canvas = captureArtworkCanvas(documentState.width / rect.width, { hideGuides: true });
  downloadBlob(canvasToPdf(canvas, filename), filename);
}

export function captureArtworkThumbnail(): string | null {
  try {
    return captureArtwork(0.25);
  } catch {
    return null;
  }
}
