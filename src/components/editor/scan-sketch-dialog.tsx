"use client";

import { useRef } from "react";
import { ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cleanupSketchPhoto } from "@/lib/canvas/scan-sketch";
import { fitRect } from "@/lib/canvas/geometry";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

export function ScanSketchButton({ showTrigger = true }: { showTrigger?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      {showTrigger ? (
        <Button variant="ghost" size="icon-sm" onClick={() => inputRef.current?.click()} aria-label="Scan sketch">
          <ScanLine />
        </Button>
      ) : null}
      <input
        ref={inputRef}
        id="scan-sketch-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) {
            return;
          }
          const store = useEditorStore.getState();
          if (!store.project || !store.document) {
            return;
          }
          const raw = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          });
          const cleaned = await cleanupSketchPhoto(raw);
          const fitted = fitRect(cleaned.width, cleaned.height, store.document.width * 0.8, store.document.height * 0.8);
          const blob = await (await fetch(cleaned.src)).blob();
          const asset = await getPersistence().saveAsset(
            {
              id: createId(),
              projectId: store.project.id,
              name: file.name,
              mimeType: "image/png",
              width: cleaned.width,
              height: cleaned.height,
              src: cleaned.src,
              createdAt: nowIso(),
            },
            blob,
          );
          store.upsertAsset(asset);
          store.addImage({
            id: createId(),
            type: "image",
            assetId: asset.id,
            kind: "scan",
            x: (store.document.width - fitted.width) / 2,
            y: (store.document.height - fitted.height) / 2,
            width: fitted.width,
            height: fitted.height,
            rotation: 0,
            opacity: 1,
            locked: false,
          });
          store.setNotice("Sketch cleaned and placed on the canvas.");
        }}
      />
    </>
  );
}
