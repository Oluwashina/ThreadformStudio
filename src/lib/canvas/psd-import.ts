import { readPsd, type Layer as PsdLayer } from "ag-psd";
import { createLayer } from "@/lib/canvas/defaults";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { ImageObject, Layer } from "@/types/studio";

function flattenPsdLayers(layers: PsdLayer[] | undefined, collected: PsdLayer[] = []): PsdLayer[] {
  for (const layer of layers ?? []) {
    if (layer.children?.length) {
      flattenPsdLayers(layer.children, collected);
      continue;
    }
    collected.push(layer);
  }
  return collected;
}

async function canvasToAsset(canvas: HTMLCanvasElement, name: string) {
  const store = useEditorStore.getState();
  if (!store.project) {
    throw new Error("Open a project first.");
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    throw new Error("Unable to import a PSD layer.");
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

export async function importPsdFile(file: File): Promise<void> {
  const store = useEditorStore.getState();
  if (!store.project || !store.document) {
    throw new Error("Open a project before importing a PSD.");
  }

  const buffer = await file.arrayBuffer();
  const psd = readPsd(buffer);
  const layers = flattenPsdLayers(psd.children).filter((layer) => layer.canvas && !layer.hidden);
  if (layers.length === 0) {
    throw new Error("This PSD has no visible pixel layers.");
  }

  const nextLayers: Layer[] = [];
  for (const layer of layers) {
    const canvas = layer.canvas;
    if (!canvas) {
      continue;
    }
    const asset = await canvasToAsset(canvas, layer.name || "PSD layer");
    const imported = createLayer("drawing", layer.name || "PSD layer");
    imported.opacity = typeof layer.opacity === "number" ? Math.min(1, layer.opacity / 255) : 1;
    imported.visible = !layer.hidden;
    const image: ImageObject = {
      id: createId(),
      type: "image",
      assetId: asset.id,
      kind: "import",
      x: layer.left ?? 0,
      y: layer.top ?? 0,
      width: canvas.width,
      height: canvas.height,
      rotation: 0,
      opacity: 1,
      locked: false,
    };
    imported.objects = [image];
    nextLayers.push(imported);
  }

  const documentState = useEditorStore.getState().document;
  if (!documentState) {
    return;
  }
  const next = structuredClone(documentState);
  next.layers = [...next.layers, ...nextLayers];
  useEditorStore.getState().commitDocument(next);
  useEditorStore.getState().setActiveLayerId(nextLayers[nextLayers.length - 1]?.id ?? documentState.layers.at(-1)?.id ?? null);
  useEditorStore.getState().setNotice(`Imported ${nextLayers.length} PSD layers.`);
}
