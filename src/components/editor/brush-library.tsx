"use client";

import { useEffect, useRef, useState } from "react";
import { BRUSH_SETS, BRUSHES } from "@/lib/canvas/brushes";
import { duplicateBrush, exportCustomBrushes, importCustomBrushes } from "@/lib/canvas/custom-brushes";
import { Button } from "@/components/ui/button";
import { blurAlongStroke, sharpenAlongStroke, smudgeAlongStroke } from "@/lib/canvas/smudge";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import { useEditorStore } from "@/stores/editor-store";
import type { BrushId, DrawingTool } from "@/types/studio";

function BrushPreview({
  brush,
  tool,
  color,
}: {
  brush?: BrushId;
  tool: DrawingTool;
  color: string;
}) {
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

    if (tool === "smudge" || tool === "blur" || tool === "sharpen") {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(8, 10, 124, 24);
      ctx.globalAlpha = 1;
      const apply = tool === "blur" ? blurAlongStroke : tool === "sharpen" ? sharpenAlongStroke : smudgeAlongStroke;
      apply(canvas, points, 10, 0.7);
      return;
    }

    if (tool === "eraser" && brush) {
      ctx.fillStyle = color;
      ctx.fillRect(8, 12, 124, 20);
      drawVariableStroke(ctx, points, 8, "#000000", 1, "destination-out", brush);
      return;
    }

    if (brush) {
      drawVariableStroke(ctx, points, 7, color, 1, "source-over", brush);
    }
  }, [brush, color, tool]);

  return <canvas ref={canvasRef} width={140} height={44} className="h-10 w-full" />;
}

const SYMMETRY_OPTIONS = [
  { id: "off", label: "Off" },
  { id: "vertical", label: "Vertical" },
  { id: "horizontal", label: "Horizontal" },
  { id: "quad", label: "Quad" },
  { id: "free", label: "Free" },
  { id: "radial", label: "Radial" },
] as const;

export function BrushLibrary() {
  const tool = useEditorStore((state) => state.tool);
  const brushId = useEditorStore((state) => state.brushId);
  const color = useEditorStore((state) => state.color);
  const setBrush = useEditorStore((state) => state.setBrush);
  const setTool = useEditorStore((state) => state.setTool);
  const symmetry = useEditorStore((state) => state.symmetry);
  const setSymmetry = useEditorStore((state) => state.setSymmetry);
  const customBrushes = useEditorStore((state) => state.customBrushes);
  const setCustomBrushes = useEditorStore((state) => state.setCustomBrushes);
  const [setId, setSetId] = useState(BRUSH_SETS[0].id);
  const activeSet = BRUSH_SETS.find((set) => set.id === setId) ?? BRUSH_SETS[0];

  return (
    <section className="space-y-3">
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Brush library</h2>
      <div className="grid grid-cols-2 gap-1">
        {SYMMETRY_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`border px-2 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
              symmetry.mode === option.id ? "border-[#1c1917] bg-white text-[#1c1917]" : "border-[#e4d9cc] bg-[#fbf7f1] text-[#6f675e]"
            }`}
            onClick={() => setSymmetry(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {BRUSH_SETS.map((set) => (
          <button
            key={set.id}
            type="button"
            className={`shrink-0 border px-2 py-1 text-[10px] tracking-[0.12em] uppercase ${
              activeSet.id === set.id ? "border-[#1c1917] bg-white text-[#1c1917]" : "border-[#e4d9cc] bg-[#fbf7f1] text-[#6f675e]"
            }`}
            onClick={() => setSetId(set.id)}
          >
            {set.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const base = brushId in BRUSHES ? (brushId as keyof typeof BRUSHES) : "marker";
            setCustomBrushes([...customBrushes, duplicateBrush(base, BRUSHES[base].label, useEditorStore.getState().brushSettings)]);
          }}
        >
          Duplicate
        </Button>
        <Button variant="outline" size="sm" onClick={() => exportCustomBrushes(customBrushes)}>
          Export
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="col-span-2"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "application/json";
            input.onchange = async () => {
              const file = input.files?.[0];
              if (!file) {
                return;
              }
              setCustomBrushes([...customBrushes, ...(await importCustomBrushes(file))]);
            };
            input.click();
          }}
        >
          Import brushes
        </Button>
      </div>
      {customBrushes.length > 0 ? (
        <div className="grid grid-cols-1 gap-2">
          {customBrushes.map((brush) => (
            <div
              key={brush.id}
              className={`border px-2 py-2 ${brushId === brush.id ? "border-[#1c1917] bg-white" : "border-[#e4d9cc] bg-[#fbf7f1]"}`}
            >
              <button type="button" className="w-full text-left" onClick={() => setBrush(brush.id, "brush")}>
                <p className="truncate text-sm text-[#1c1917]">{brush.label}</p>
              </button>
              <div className="mt-1 grid grid-cols-2 gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCustomBrushes(
                      customBrushes.map((item) =>
                        item.id === brush.id ? { ...item, settings: { ...useEditorStore.getState().brushSettings } } : item,
                      ),
                    )
                  }
                >
                  Save settings
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCustomBrushes(customBrushes.filter((item) => item.id !== brush.id))}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-2">
        {activeSet.items.map((item) => {
          const active = item.brush
            ? brushId === item.brush && (item.tool === "eraser" ? tool === "eraser" : tool !== "eraser")
            : tool === item.tool;
          return (
            <button
              key={item.id}
              type="button"
              className={`w-full border px-2 py-2 text-left ${active ? "border-[#1c1917] bg-white" : "border-[#e4d9cc] bg-[#fbf7f1]"}`}
              onClick={() => {
                if (item.brush) {
                  setBrush(item.brush, item.tool);
                  return;
                }
                setTool(item.tool);
              }}
            >
              <p className="truncate text-sm text-[#1c1917]">{item.label}</p>
              <BrushPreview brush={item.brush} tool={item.tool} color={color} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
