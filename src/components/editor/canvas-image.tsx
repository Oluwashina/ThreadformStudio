"use client";

import { Image as KonvaImage } from "react-konva";
import type Konva from "konva";
import { useHtmlImage } from "@/hooks/use-html-image";
import type { ImageObject } from "@/types/studio";

interface CanvasImageProps {
  object: ImageObject;
  src: string | undefined;
  listening: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<ImageObject>) => void;
  nodeRef?: (node: Konva.Image | null) => void;
}

export function CanvasImage({
  object,
  src,
  listening,
  onSelect,
  onChange,
  nodeRef,
}: CanvasImageProps) {
  const image = useHtmlImage(src);

  if (!image) {
    return null;
  }

  return (
    <KonvaImage
      id={object.id}
      image={image}
      x={object.x}
      y={object.y}
      width={object.width}
      height={object.height}
      rotation={object.rotation}
      opacity={object.opacity}
      globalCompositeOperation={object.blendMode && object.blendMode !== "normal" ? object.blendMode : "source-over"}
      draggable={listening && !object.locked}
      listening={listening}
      ref={nodeRef}
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={(event) => {
        onChange({ x: event.target.x(), y: event.target.y() });
      }}
      onTransformEnd={(event) => {
        const node = event.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        node.scaleX(1);
        node.scaleY(1);
        onChange({
          x: node.x(),
          y: node.y(),
          rotation: node.rotation(),
          width: Math.max(24, node.width() * scaleX),
          height: Math.max(24, node.height() * scaleY),
        });
      }}
    />
  );
}
