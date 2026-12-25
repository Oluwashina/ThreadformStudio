import { getRegisteredArtboard, getRegisteredStage } from "@/lib/canvas/stage-registry";
import { downloadDataUrl } from "@/lib/export/png";
import { useEditorStore } from "@/stores/editor-store";

function captureArtwork(pixelRatio: number): string {
  const stage = getRegisteredStage();
  const artboard = getRegisteredArtboard();
  const documentState = useEditorStore.getState().document;
  if (!stage || !artboard || !documentState) {
    throw new Error("Canvas is not ready to export.");
  }

  const rect = artboard.getClientRect({ skipShadow: true, skipStroke: true });
  const source = stage.toCanvas({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    pixelRatio,
  });
  if (!useEditorStore.getState().canvasFlipped) {
    return source.toDataURL("image/png");
  }

  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext("2d");
  if (!context) {
    return source.toDataURL("image/png");
  }
  context.translate(canvas.width, 0);
  context.scale(-1, 1);
  context.drawImage(source, 0, 0);
  return canvas.toDataURL("image/png");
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

export function captureArtworkThumbnail(): string | null {
  try {
    return captureArtwork(0.25);
  } catch {
    return null;
  }
}
