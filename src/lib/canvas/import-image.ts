import { fitRect } from "@/lib/canvas/geometry";
import { isAllowedImage, readImageFile } from "@/lib/files";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { ImageObject } from "@/types/studio";

export async function importImageToCanvas(
  file: File,
  kind: ImageObject["kind"] = "import",
): Promise<void> {
  if (!isAllowedImage(file)) {
    throw new Error("Use a PNG, JPEG, or WebP image.");
  }

  const store = useEditorStore.getState();
  if (!store.project || !store.document) {
    throw new Error("Open a project before importing artwork.");
  }

  const image = await readImageFile(file);
  const fitted = fitRect(image.width, image.height, store.document.width * 0.7, store.document.height * 0.7);
  const asset = await getPersistence().saveAsset(
    {
      id: createId(),
      projectId: store.project.id,
      name: file.name,
      mimeType: file.type,
      width: image.width,
      height: image.height,
      src: image.src,
      createdAt: nowIso(),
    },
    file,
  );

  store.upsertAsset(asset);
  store.addImage({
    id: createId(),
    type: "image",
    assetId: asset.id,
    kind,
    x: (store.document.width - fitted.width) / 2,
    y: (store.document.height - fitted.height) / 2,
    width: fitted.width,
    height: fitted.height,
    rotation: 0,
    opacity: kind === "reference" ? 0.7 : kind === "croquis" ? 0.55 : 1,
    locked: kind === "croquis",
  });
}

export async function addCroquisToCanvas(src: string, name: string, width: number, height: number): Promise<void> {
  const store = useEditorStore.getState();
  if (!store.project || !store.document) {
    throw new Error("Open a project before adding a croquis.");
  }

  const fitted = fitRect(width, height, store.document.width * 0.55, store.document.height * 0.86);
  const response = await fetch(src);
  const blob = await response.blob();
  const asset = await getPersistence().saveAsset(
    {
      id: createId(),
      projectId: store.project.id,
      name,
      mimeType: blob.type || "image/svg+xml",
      width,
      height,
      src,
      createdAt: nowIso(),
    },
    blob,
  );

  store.upsertAsset({ ...asset, src: asset.src || src });
  store.addImage({
    id: createId(),
    type: "image",
    assetId: asset.id,
    kind: "croquis",
    x: (store.document.width - fitted.width) / 2,
    y: (store.document.height - fitted.height) / 2,
    width: fitted.width,
    height: fitted.height,
    rotation: 0,
    opacity: 0.55,
    locked: true,
  });
}
