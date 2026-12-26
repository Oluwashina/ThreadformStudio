import { renderLayerMask } from "@/lib/canvas/layer-mask";
import { clipCanvasToSelection, extractMaskedRegion, punchSelectionHole } from "@/lib/canvas/selection";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { CanvasObject, ImageObject } from "@/types/studio";

function objectTouchesMask(object: CanvasObject, mask: Uint8Array, width: number, height: number): boolean {
  const samples: { x: number; y: number }[] = [];
  if (object.type === "stroke") {
    samples.push(...object.points);
  } else {
    samples.push(
      { x: object.x, y: object.y },
      { x: object.x + object.width, y: object.y },
      { x: object.x, y: object.y + object.height },
      { x: object.x + object.width, y: object.y + object.height },
      { x: object.x + object.width / 2, y: object.y + object.height / 2 },
    );
  }
  return samples.some((point) => {
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    return x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  });
}

async function canvasToAsset(canvas: HTMLCanvasElement, name: string) {
  const store = useEditorStore.getState();
  if (!store.project) {
    throw new Error("Open a project first.");
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Unable to save the transformed region.");
  }
  const asset = await getPersistence().saveAsset(
    {
      id: createId(),
      projectId: store.project.id,
      name,
      mimeType: "image/png",
      width: canvas.width,
      height: canvas.height,
      src: "",
      createdAt: nowIso(),
    },
    blob,
  );
  store.upsertAsset(asset);
  return asset;
}

export async function beginRegionTransform(): Promise<void> {
  const store = useEditorStore.getState();
  const documentState = store.document;
  const layer = documentState?.layers.find((item) => item.id === store.activeLayerId);
  if (!documentState || !layer || layer.locked || !store.selectionMask) {
    store.setNotice("Make a selection on an unlocked layer first.");
    return;
  }

  const kept = layer.objects.filter(
    (object) => !objectTouchesMask(object, store.selectionMask!, documentState.width, documentState.height),
  );
  const touched = layer.objects.filter((object) =>
    objectTouchesMask(object, store.selectionMask!, documentState.width, documentState.height),
  );
  const source = await renderLayerMask(
    { ...layer, opacity: 1, objects: touched.length > 0 ? touched : layer.objects },
    store.assets,
    documentState.width,
    documentState.height,
    store.customBrushes,
  );
  const extracted = extractMaskedRegion(source, store.selectionMask, documentState.width, documentState.height);
  if (!extracted) {
    store.setNotice("The selection is empty.");
    return;
  }
  const remaining = punchSelectionHole(source, store.selectionMask, documentState.width, documentState.height);
  const remainingAsset = await canvasToAsset(remaining, "Layer");
  const regionAsset = await canvasToAsset(extracted.canvas, "Selection");

  const remainingImage: ImageObject = {
    id: createId(),
    type: "image",
    assetId: remainingAsset.id,
    kind: "smudge",
    x: 0,
    y: 0,
    width: documentState.width,
    height: documentState.height,
    rotation: 0,
    opacity: 1,
    locked: false,
  };
  const regionImage: ImageObject = {
    id: createId(),
    type: "image",
    assetId: regionAsset.id,
    kind: "selection",
    x: extracted.bounds.x,
    y: extracted.bounds.y,
    width: extracted.bounds.width,
    height: extracted.bounds.height,
    rotation: 0,
    opacity: 1,
    locked: false,
  };

  store.replaceLayerObjects(layer.id, [...kept, remainingImage, regionImage]);
  store.setSelectedObjectId(regionImage.id);
  store.setTool("select");
  store.clearSelection();
  store.setNotice("Drag the handles to transform the selection.");
}

export async function clipStrokeCanvasToSelection(
  canvas: HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  const store = useEditorStore.getState();
  if (!store.document || !store.selectionMask) {
    return canvas;
  }
  clipCanvasToSelection(canvas, store.selectionMask, store.document.width, store.document.height);
  return canvas;
}
