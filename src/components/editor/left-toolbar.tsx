"use client";

import {
  Circle,
  Eraser,
  Hand,
  Minus,
  MousePointer2,
  Paintbrush,
  PenLine,
  Pencil,
  Pipette,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/stores/editor-store";
import type { DrawingTool } from "@/types/studio";

const TOOLS: { id: DrawingTool; label: string; icon: typeof Pencil }[] = [
  { id: "select", label: "Select (V)", icon: MousePointer2 },
  { id: "pan", label: "Pan (H)", icon: Hand },
  { id: "pencil", label: "Pencil (P)", icon: Pencil },
  { id: "brush", label: "Brush (B)", icon: Paintbrush },
  { id: "pen", label: "Pen (N)", icon: PenLine },
  { id: "eraser", label: "Eraser (E)", icon: Eraser },
  { id: "line", label: "Line (L)", icon: Minus },
  { id: "rect", label: "Rectangle (R)", icon: Square },
  { id: "ellipse", label: "Ellipse (O)", icon: Circle },
  { id: "eyedropper", label: "Eyedropper (I)", icon: Pipette },
];

export function LeftToolbar() {
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);
  const leftOpen = useEditorStore((state) => state.leftOpen);

  if (!leftOpen) {
    return null;
  }

  return (
    <aside className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-[#e4d9cc] bg-[#f7f1e8] py-3">
      {TOOLS.map((item) => {
        const Icon = item.icon;
        const active = tool === item.id;
        return (
          <Button
            key={item.id}
            variant={active ? "default" : "ghost"}
            size="icon"
            aria-label={item.label}
            title={item.label}
            onClick={() => setTool(item.id)}
          >
            <Icon />
          </Button>
        );
      })}
    </aside>
  );
}
