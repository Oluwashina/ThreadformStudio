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
  return stage.toDataURL({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    pixelRatio,
    mimeType: "image/png",
  });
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
