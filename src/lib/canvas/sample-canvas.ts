import { renderLayerMask } from "@/lib/canvas/layer-mask";
import type { AssetRecord, CanvasDocument } from "@/types/studio";

export async function sampleDocumentImage(
  documentState: CanvasDocument,
  assets: Record<string, AssetRecord>,
  sampleAll: boolean,
  activeLayerId: string | null,
): Promise<ImageData | null> {
  const canvas = document.createElement("canvas");
  canvas.width = documentState.width;
  canvas.height = documentState.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return null;
  }
  if (documentState.background !== "transparent") {
    ctx.fillStyle = documentState.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  for (const layer of documentState.layers) {
    if (!layer.visible) {
      continue;
    }
    if (!sampleAll && layer.id !== activeLayerId) {
      continue;
    }
    const layerCanvas = await renderLayerMask({ ...layer, opacity: 1 }, assets, documentState.width, documentState.height);
    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.globalCompositeOperation = layer.blendMode === "normal" ? "source-over" : (layer.blendMode as GlobalCompositeOperation);
    ctx.drawImage(layerCanvas, 0, 0);
    ctx.restore();
  }

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
