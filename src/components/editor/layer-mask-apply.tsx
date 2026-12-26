"use client";

import { useMemo } from "react";
import { Image as KonvaImage } from "react-konva";
import { useHtmlImage } from "@/hooks/use-html-image";
import { maskToAlphaCanvas } from "@/lib/canvas/layer-masks";

export function LayerMaskApply({
  src,
  width,
  height,
}: {
  src: string | undefined;
  width: number;
  height: number;
}) {
  const image = useHtmlImage(src);
  const mask = useMemo(() => {
    if (!image) {
      return null;
    }
    return maskToAlphaCanvas(image, width, height);
  }, [height, image, width]);

  if (!mask) {
    return null;
  }
  return (
    <KonvaImage
      image={mask}
      width={width}
      height={height}
      listening={false}
      globalCompositeOperation="destination-in"
    />
  );
}
