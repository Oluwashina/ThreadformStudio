"use client";

import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useEditorStore } from "@/stores/editor-store";

const BACKGROUNDS = [
  { id: "#f4efe6", label: "Warm paper" },
  { id: "#ffffff", label: "White" },
  { id: "#efe7dc", label: "Stone" },
  { id: "transparent", label: "Transparent" },
];

export function PropertiesPanel() {
  const strokeWidth = useEditorStore((state) => state.strokeWidth);
  const opacity = useEditorStore((state) => state.opacity);
  const setStrokeWidth = useEditorStore((state) => state.setStrokeWidth);
  const setOpacity = useEditorStore((state) => state.setOpacity);
  const documentState = useEditorStore((state) => state.document);
  const setBackground = useEditorStore((state) => state.setBackground);
  const zoom = useEditorStore((state) => state.zoom);

  return (
    <section className="space-y-4">
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Canvas</h2>
      <div className="space-y-2">
        <Label>Stroke width · {Math.round(strokeWidth)}</Label>
        <Slider
          min={1}
          max={48}
          step={1}
          value={[strokeWidth]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value;
            setStrokeWidth(next ?? strokeWidth);
          }}
        />
      </div>
      <div className="space-y-2">
        <Label>Opacity · {Math.round(opacity * 100)}%</Label>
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
      <div className="space-y-2">
        <Label>Background</Label>
        <div className="grid grid-cols-2 gap-2">
          {BACKGROUNDS.map((background) => (
            <button
              key={background.id}
              type="button"
              onClick={() => setBackground(background.id)}
              className={`border px-2 py-2 text-left text-xs ${
                documentState?.background === background.id ? "border-[#1c1917]" : "border-[#e4d9cc]"
              }`}
            >
              {background.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-[#8a8178]">
        {documentState ? `${documentState.width} × ${documentState.height}px` : ""} · {Math.round(zoom * 100)}%
      </p>
    </section>
  );
}
