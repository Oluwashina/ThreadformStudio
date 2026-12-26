"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { BRUSHES, isBlendTool, isPaintBrushTool } from "@/lib/canvas/brushes";
import { useEditorStore } from "@/stores/editor-store";
import type { TextAlign, TextObject } from "@/types/studio";

const TEXT_FONTS = [
  { id: "Cormorant Garamond, Georgia, serif", label: "Editorial" },
  { id: "Geist, Helvetica, sans-serif", label: "Studio" },
  { id: "Georgia, serif", label: "Serif" },
];

const BACKGROUNDS = [
  { id: "#f4efe6", label: "Warm paper" },
  { id: "#ffffff", label: "White" },
  { id: "#efe7dc", label: "Stone" },
  { id: "transparent", label: "Transparent" },
];

export function PropertiesPanel() {
  const strokeWidth = useEditorStore((state) => state.strokeWidth);
  const opacity = useEditorStore((state) => state.opacity);
  const streamline = useEditorStore((state) => state.streamline);
  const pressureSmoothing = useEditorStore((state) => state.pressureSmoothing);
  const setStrokeWidth = useEditorStore((state) => state.setStrokeWidth);
  const setOpacity = useEditorStore((state) => state.setOpacity);
  const setStreamline = useEditorStore((state) => state.setStreamline);
  const setPressureSmoothing = useEditorStore((state) => state.setPressureSmoothing);
  const documentState = useEditorStore((state) => state.document);
  const setBackground = useEditorStore((state) => state.setBackground);
  const zoom = useEditorStore((state) => state.zoom);
  const tool = useEditorStore((state) => state.tool);
  const brushId = useEditorStore((state) => state.brushId);
  const selectedObjectId = useEditorStore((state) => state.selectedObjectId);
  const textSize = useEditorStore((state) => state.textSize);
  const textFont = useEditorStore((state) => state.textFont);
  const textAlign = useEditorStore((state) => state.textAlign);
  const setTextSize = useEditorStore((state) => state.setTextSize);
  const setTextFont = useEditorStore((state) => state.setTextFont);
  const setTextAlign = useEditorStore((state) => state.setTextAlign);
  const updateObject = useEditorStore((state) => state.updateObject);
  const setPerspective = useEditorStore((state) => state.setPerspective);
  const setPerspectiveMode = useEditorStore((state) => state.setPerspectiveMode);
  const selectedText = documentState?.layers
    .flatMap((layer) => layer.objects)
    .find((object): object is TextObject => object.type === "text" && object.id === selectedObjectId);
  const perspective = documentState?.perspective;
  const brushLabel = isPaintBrushTool(tool)
    ? BRUSHES[brushId]?.label ?? "Brush"
    : tool === "eraser"
      ? BRUSHES[brushId]?.label ?? "Eraser"
      : tool === "smudge"
        ? "Smear"
        : tool === "blur"
          ? "Blur"
          : tool === "sharpen"
            ? "Sharpen"
            : tool === "text"
              ? "Text"
              : tool === "line"
                ? "Line"
                : tool === "rect"
                  ? "Rectangle"
                  : tool === "ellipse"
                    ? "Ellipse"
                    : null;

  return (
    <section className="space-y-4">
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Canvas</h2>
      {brushLabel ? (
        <p className="text-xs text-[#6f675e]">
          {isBlendTool(tool) || tool === "eraser" || tool === "text" || tool === "line" || tool === "rect" || tool === "ellipse"
            ? brushLabel
            : `Brush · ${brushLabel}`}
        </p>
      ) : null}
      {tool === "text" || selectedText ? (
        <div className="space-y-3 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
          <Label>Text size · {Math.round(selectedText?.fontSize ?? textSize)}</Label>
          <Slider
            min={12}
            max={120}
            step={1}
            value={[selectedText?.fontSize ?? textSize]}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value;
              const size = next ?? textSize;
              setTextSize(size);
              if (selectedText) {
                updateObject(selectedText.id, { fontSize: size, height: Math.max(selectedText.height, size * 1.6) });
              }
            }}
          />
          <div className="grid grid-cols-3 gap-1">
            {TEXT_FONTS.map((font) => (
              <button
                key={font.id}
                type="button"
                className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
                  (selectedText?.fontFamily ?? textFont) === font.id
                    ? "border-[#1c1917] bg-white"
                    : "border-[#e4d9cc]"
                }`}
                onClick={() => {
                  setTextFont(font.id);
                  if (selectedText) {
                    updateObject(selectedText.id, { fontFamily: font.id });
                  }
                }}
              >
                {font.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(["left", "center", "right"] as TextAlign[]).map((align) => (
              <button
                key={align}
                type="button"
                className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
                  (selectedText?.align ?? textAlign) === align ? "border-[#1c1917] bg-white" : "border-[#e4d9cc]"
                }`}
                onClick={() => {
                  setTextAlign(align);
                  if (selectedText) {
                    updateObject(selectedText.id, { align });
                  }
                }}
              >
                {align}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
        <Label>Perspective</Label>
        <div className="grid grid-cols-4 gap-1">
          {(["off", "1", "2", "3"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
                (perspective?.mode ?? "off") === mode ? "border-[#1c1917] bg-white" : "border-[#e4d9cc]"
              }`}
              onClick={() => setPerspectiveMode(mode)}
            >
              {mode === "off" ? "Off" : `${mode} pt`}
            </button>
          ))}
        </div>
        {perspective && perspective.mode !== "off" ? (
          <>
            <Label>Guide density · {perspective.density}</Label>
            <Slider
              min={6}
              max={24}
              step={1}
              value={[perspective.density]}
              onValueChange={(value) => {
                const next = Array.isArray(value) ? value[0] : value;
                setPerspective({ density: next ?? perspective.density });
              }}
            />
            <div className="grid grid-cols-2 gap-1">
              <Button
                variant={perspective.snap ? "default" : "outline"}
                size="sm"
                onClick={() => setPerspective({ snap: !perspective.snap })}
              >
                {perspective.snap ? "Snap on" : "Snap off"}
              </Button>
              <Button
                variant={perspective.locked ? "default" : "outline"}
                size="sm"
                onClick={() => setPerspective({ locked: !perspective.locked })}
              >
                {perspective.locked ? "Guides locked" : "Lock guides"}
              </Button>
              <Button
                variant={perspective.visible ? "outline" : "default"}
                size="sm"
                onClick={() => setPerspective({ visible: !perspective.visible })}
              >
                {perspective.visible ? "Hide guides" : "Show guides"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPerspectiveMode(perspective.mode)}>
                Reset guides
              </Button>
            </div>
          </>
        ) : null}
      </div>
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
        <Label>StreamLine · {Math.round(streamline * 100)}%</Label>
        <Slider
          min={0}
          max={1}
          step={0.01}
          value={[streamline]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value;
            setStreamline(next ?? streamline);
          }}
        />
      </div>
      <div className="space-y-2">
        <Label>Pressure · {Math.round(pressureSmoothing * 100)}%</Label>
        <Slider
          min={0}
          max={1}
          step={0.01}
          value={[pressureSmoothing]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value;
            setPressureSmoothing(next ?? pressureSmoothing);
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
