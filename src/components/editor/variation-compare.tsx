"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { renderLayerMask } from "@/lib/canvas/layer-mask";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

async function renderDocumentPreview(projectId: string, variationId: string): Promise<string | null> {
  const snapshot = await getPersistence().loadStudio(projectId, variationId);
  if (!snapshot) {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = snapshot.document.width;
  canvas.height = snapshot.document.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  ctx.fillStyle = snapshot.document.background === "transparent" ? "#ffffff" : snapshot.document.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const assets = Object.fromEntries(snapshot.assets.map((asset) => [asset.id, asset]));
  for (const layer of snapshot.document.layers) {
    if (!layer.visible) {
      continue;
    }
    const layerCanvas = await renderLayerMask(layer, assets, canvas.width, canvas.height);
    ctx.save();
    ctx.globalCompositeOperation = layer.blendMode === "normal" ? "source-over" : layer.blendMode;
    ctx.drawImage(layerCanvas, 0, 0);
    ctx.restore();
  }
  return canvas.toDataURL("image/png");
}

export function VariationCompare({ showTrigger = true }: { showTrigger?: boolean }) {
  const project = useEditorStore((state) => state.project);
  const variations = useEditorStore((state) => state.variations);
  const compareVariationId = useEditorStore((state) => state.compareVariationId);
  const setCompareVariationId = useEditorStore((state) => state.setCompareVariationId);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);

  useEffect(() => {
    if (!project || !compareVariationId) {
      return;
    }
    void renderDocumentPreview(project.id, project.activeVariationId).then(setLeft);
    void renderDocumentPreview(project.id, compareVariationId).then(setRight);
  }, [compareVariationId, project]);

  return (
    <Dialog open={Boolean(compareVariationId)} onOpenChange={(open) => !open && setCompareVariationId(null)}>
      {showTrigger ? (
        <DialogTrigger
          render={<Button variant="ghost" size="sm" />}
          onClick={() => {
            const other = variations.find((variation) => variation.id !== project?.activeVariationId);
            if (other) {
              setCompareVariationId(other.id);
            }
          }}
        >
          Compare
        </DialogTrigger>
      ) : null}
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Compare variations</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-1">
          {variations
            .filter((variation) => variation.id !== project?.activeVariationId)
            .map((variation) => (
              <Button
                key={variation.id}
                size="sm"
                variant={compareVariationId === variation.id ? "default" : "outline"}
                onClick={() => setCompareVariationId(variation.id)}
              >
                {variation.name}
              </Button>
            ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {left ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={left} alt="Current variation" className="w-full border border-[#e4d9cc] bg-white" />
          ) : null}
          {right ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={right} alt="Compared variation" className="w-full border border-[#e4d9cc] bg-white" />
          ) : (
            <p className="text-xs text-[#8a8178]">Choose another variation to compare.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
