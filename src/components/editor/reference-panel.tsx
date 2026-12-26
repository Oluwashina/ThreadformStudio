"use client";

import { useRef } from "react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { importImageToCanvas } from "@/lib/canvas/import-image";
import { useEditorStore } from "@/stores/editor-store";

export function ReferencePanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const assets = useEditorStore((state) => state.assets);
  const documentState = useEditorStore((state) => state.document);
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const updateObject = useEditorStore((state) => state.updateObject);
  const setReferenceOverlay = useEditorStore((state) => state.setReferenceOverlay);
  const overlay = useEditorStore((state) => state.referenceOverlay);

  const selected = documentState?.layers
    .flatMap((layer) => layer.objects)
    .find((object) => object.id === selectedObjectId);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">References</h2>
        <Button variant="ghost" size="icon-sm" onClick={() => inputRef.current?.click()} aria-label="Upload reference">
          <ImagePlus />
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) {
            return;
          }
          await importImageToCanvas(file, "reference");
          event.target.value = "";
        }}
      />
      <div className="grid grid-cols-3 gap-2">
        {Object.values(assets).map((asset) => (
          <button
            key={asset.id}
            type="button"
            className="aspect-square overflow-hidden border border-[#e4d9cc] bg-white"
            onClick={() => {
              const store = useEditorStore.getState();
              if (!store.document) {
                return;
              }
              store.addImage({
                id: crypto.randomUUID(),
                type: "image",
                assetId: asset.id,
                kind: "reference",
                x: 80,
                y: 80,
                width: Math.min(asset.width, store.document.width * 0.45),
                height: Math.min(asset.height, store.document.height * 0.45),
                rotation: 0,
                opacity: 0.75,
                locked: false,
              });
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset.src} alt={asset.name} className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      {overlay ? (
        <div className="space-y-2">
          <Button variant={overlay.visible ? "default" : "outline"} size="sm" className="w-full" onClick={() => setReferenceOverlay({ ...overlay, visible: !overlay.visible })}>
            {overlay.visible ? "Hide overlay" : "Show overlay"}
          </Button>
          <Slider min={0.1} max={1} step={0.01} value={[overlay.opacity]} onValueChange={(value) => setReferenceOverlay({ ...overlay, opacity: (Array.isArray(value) ? value[0] : value) ?? overlay.opacity })} />
        </div>
      ) : null}
      {selected?.type === "image" ? (
        <div className="space-y-2">
          <p className="text-xs text-[#6f675e]">Selected image opacity</p>
          <Slider
            min={0.05}
            max={1}
            step={0.01}
            value={[selected.opacity]}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value;
              updateObject(selected.id, { opacity: next ?? selected.opacity });
            }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => updateObject(selected.id, { locked: !selected.locked })}
          >
            {selected.locked ? "Unlock image" : "Lock as reference"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const src = assets[selected.assetId]?.src;
              if (src) {
                setReferenceOverlay({ src, opacity: 0.7, visible: true });
              }
            }}
          >
            Pin as overlay
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const store = useEditorStore.getState();
              const garment = store.document?.layers.find((layer) => layer.kind === "garment");
              if (!garment) {
                return;
              }
              store.addImage({ ...selected, id: crypto.randomUUID(), kind: "fabric", locked: false }, garment.id);
              store.setNotice("Fabric placed on the garment layer. Clip the layer to keep it inside the shape.");
            }}
          >
            Use as fabric
          </Button>
        </div>
      ) : (
        <p className="text-xs text-[#8a8178]">PNG, JPEG, and WebP files can be placed on the canvas.</p>
      )}
    </section>
  );
}
