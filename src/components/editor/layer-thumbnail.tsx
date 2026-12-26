"use client";

import { useEffect, useRef } from "react";
import { renderLayerMask } from "@/lib/canvas/layer-mask";
import type { AssetRecord, Layer } from "@/types/studio";

export function LayerThumbnail({
  layer,
  assets,
  width,
  height,
}: {
  layer: Layer;
  assets: Record<string, AssetRecord>;
  width: number;
  height: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    void renderLayerMask({ ...layer, opacity: 1 }, assets, width, height).then((mask) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (cancelled || !canvas || !ctx) {
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#f4efe6";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    });
    return () => {
      cancelled = true;
    };
  }, [assets, height, layer, width]);

  return <canvas ref={canvasRef} width={36} height={48} className="h-12 w-9 shrink-0 border border-[#e4d9cc] bg-[#f4efe6]" />;
}
