"use client";

import {
  Blend,
  Circle,
  Crop,
  Eraser,
  Hand,
  Lasso,
  Minus,
  MousePointer2,
  Paintbrush,
  PaintBucket,
  Pipette,
  ScanSearch,
  Square,
  SquareDashed,
  Type,
  Wand2,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRUSHES, isBlendTool, isPaintBrushTool } from "@/lib/canvas/brushes";
import { useEditorStore } from "@/stores/editor-store";
import type { DrawingTool } from "@/types/studio";

const TOOLS: { id: DrawingTool; label: string; icon: typeof Paintbrush }[] = [
  { id: "select", label: "Select", icon: MousePointer2 },
  { id: "pan", label: "Pan", icon: Hand },
  { id: "brush", label: "Brush", icon: Paintbrush },
  { id: "smudge", label: "Smudge", icon: Blend },
  { id: "eraser", label: "Eraser", icon: Eraser },
  { id: "line", label: "Line", icon: Minus },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "lasso", label: "Lasso", icon: Lasso },
  { id: "select-rect", label: "Marquee", icon: Crop },
  { id: "wand", label: "Magic wand", icon: Wand2 },
  { id: "transform", label: "Transform selection", icon: ScanSearch },
  { id: "liquify", label: "Liquify", icon: Waves },
  { id: "mask", label: "Layer mask", icon: SquareDashed },
  { id: "eyedropper", label: "Eyedropper", icon: Pipette },
  { id: "fill", label: "ColorDrop", icon: PaintBucket },
  { id: "lasso-fill", label: "Lasso fill", icon: Lasso },
  { id: "text", label: "Text", icon: Type },
];

export function LeftToolbar({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const tool = useEditorStore((state) => state.tool);
  const brushId = useEditorStore((state) => state.brushId);
  const setTool = useEditorStore((state) => state.setTool);
  const color = useEditorStore((state) => state.color);
  const setColor = useEditorStore((state) => state.setColor);
  const strokeWidth = useEditorStore((state) => state.strokeWidth);
  const setStrokeWidth = useEditorStore((state) => state.setStrokeWidth);
  const streamline = useEditorStore((state) => state.streamline);
  const setStreamline = useEditorStore((state) => state.setStreamline);
  const leftOpen = useEditorStore((state) => state.leftOpen);

  if (!leftOpen && orientation === "vertical") {
    return null;
  }

  return (
    <aside
      data-tour="studio-tools"
      className={
        orientation === "horizontal"
          ? "flex shrink-0 items-center gap-2 overflow-x-auto border-t border-[#e0d4c6] bg-[#f6f0e7] px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          : "flex min-h-0 w-[60px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-[#e0d4c6] bg-[#f6f0e7] py-3"
      }
    >
      {orientation === "horizontal" ? (
        <label className="flex shrink-0 items-center gap-2 border border-[#e0d4c6] bg-[#fbf7f1] px-2 py-1">
          <input
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            className="size-8 cursor-pointer border-0 bg-transparent p-0"
            aria-label="Stroke color"
          />
          <input
            type="range"
            min={1}
            max={48}
            value={strokeWidth}
            onChange={(event) => setStrokeWidth(Number(event.target.value))}
            className="w-20 accent-[#1c1917]"
            aria-label="Stroke width"
          />
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={streamline}
            onChange={(event) => setStreamline(Number(event.target.value))}
            className="w-16 accent-[#1c1917]"
            aria-label="StreamLine"
          />
        </label>
      ) : null}
      {TOOLS.map((item) => {
        const Icon = item.icon;
        const active =
          tool === item.id ||
          (item.id === "brush" && isPaintBrushTool(tool)) ||
          (item.id === "smudge" && isBlendTool(tool));
        const label = item.id === "brush" ? BRUSHES[brushId as keyof typeof BRUSHES]?.label ?? item.label : item.label;
        return (
          <Button
            key={item.id}
            variant={active ? "default" : "ghost"}
            size="icon"
            className="size-10 shrink-0"
            aria-label={label}
            title={label}
            onClick={() => setTool(item.id)}
          >
            <Icon />
          </Button>
        );
      })}
    </aside>
  );
}
