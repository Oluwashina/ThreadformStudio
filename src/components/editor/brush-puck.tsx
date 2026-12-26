"use client";

import { Slider } from "@/components/ui/slider";
import { useEditorStore } from "@/stores/editor-store";

export function BrushPuck() {
  const strokeWidth = useEditorStore((state) => state.strokeWidth);
  const opacity = useEditorStore((state) => state.opacity);
  const setStrokeWidth = useEditorStore((state) => state.setStrokeWidth);
  const setOpacity = useEditorStore((state) => state.setOpacity);
  const tool = useEditorStore((state) => state.tool);

  if (tool === "pan" || tool === "select" || tool === "text") {
    return null;
  }

  return (
    <div className="absolute right-3 bottom-3 z-10 w-40 space-y-2 border border-[#e0d4c6] bg-[#f6f0e7]/95 p-2 shadow-sm">
      <p className="text-[10px] tracking-[0.14em] text-[#6f675e] uppercase">Size · {Math.round(strokeWidth)}</p>
      <Slider
        min={1}
        max={64}
        step={1}
        value={[strokeWidth]}
        onValueChange={(value) => {
          const next = Array.isArray(value) ? value[0] : value;
          setStrokeWidth(next ?? strokeWidth);
        }}
      />
      <p className="text-[10px] tracking-[0.14em] text-[#6f675e] uppercase">Opacity · {Math.round(opacity * 100)}%</p>
      <Slider
        min={0.05}
        max={1}
        step={0.01}
        value={[opacity]}
        onValueChange={(value) => {
          const next = Array.isArray(value) ? value[0] : value;
          setOpacity(next ?? opacity);
        }}
      />
    </div>
  );
}
