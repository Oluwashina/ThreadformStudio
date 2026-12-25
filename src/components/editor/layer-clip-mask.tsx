"use client";

import { useEffect, useState } from "react";
import { Image as KonvaImage } from "react-konva";
import { renderLayerMask } from "@/lib/canvas/layer-mask";
import type { AssetRecord, Layer } from "@/types/studio";

interface LayerClipMaskProps {
  source: Layer;
  assets: Record<string, AssetRecord>;
  width: number;
  height: number;
}

export function LayerClipMask({ source, assets, width, height }: LayerClipMaskProps) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    void renderLayerMask(source, assets, width, height).then((next) => {
      if (!cancelled) {
        setCanvas(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [assets, height, source, width]);

  if (!canvas) {
    return null;
  }

  return (
    <KonvaImage
      image={canvas}
      width={width}
      height={height}
      listening={false}
      globalCompositeOperation="destination-in"
    />
  );
}
