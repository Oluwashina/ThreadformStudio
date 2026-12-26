"use client";

import { useEffect, useRef } from "react";
import { BRUSH_LIBRARY, BRUSHES } from "@/lib/canvas/brushes";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import { useEditorStore } from "@/stores/editor-store";

function BrushPreview({ brush, color }: { brush: (typeof BRUSH_LIBRARY)[number]["brush"]; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const points = Array.from({ length: 18 }, (_, index) => ({
      x: 10 + index * 7,
      y: 22 + Math.sin(index / 2.4) * 8,
      pressure: 0.35 + (index / 17) * 0.6,
    }));
    drawVariableStroke(ctx, points, 7, color, 1, "source-over", brush);
  }, [brush, color]);

  return <canvas ref={canvasRef} width={140} height={44} className="h-11 w-full" />;
}

const SYMMETRY_OPTIONS = [
  { id: "off", label: "Off" },
  { id: "vertical", label: "Vertical" },
  { id: "horizontal", label: "Horizontal" },
  { id: "quad", label: "Quad" },
] as const;

export function BrushLibrary() {
  const tool = useEditorStore((state) => state.tool);
  const color = useEditorStore((state) => state.color);
  const setTool = useEditorStore((state) => state.setTool);
  const symmetry = useEditorStore((state) => state.symmetry);
  const setSymmetry = useEditorStore((state) => state.setSymmetry);

  return (
    <section className="space-y-3">
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Brush library</h2>
      <div className="grid grid-cols-4 gap-1">
        {SYMMETRY_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
              symmetry === option.id ? "border-[#1c1917] bg-white text-[#1c1917]" : "border-[#e4d9cc] bg-[#fbf7f1] text-[#6f675e]"
            }`}
            onClick={() => setSymmetry(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {BRUSH_LIBRARY.map((item) => {
          const active = tool === item.tool;
          return (
            <button
              key={item.tool}
              type="button"
              className={`w-full border px-2 py-2 text-left ${active ? "border-[#1c1917] bg-white" : "border-[#e4d9cc] bg-[#fbf7f1]"}`}
              onClick={() => setTool(item.tool)}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#1c1917]">{BRUSHES[item.brush].label}</p>
                <p className="text-[10px] tracking-[0.16em] text-[#8a8178] uppercase">{item.brush}</p>
              </div>
              <BrushPreview brush={item.brush} color={color} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
