"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { BRUSHES, isBlendTool, isPaintBrushTool } from "@/lib/canvas/brushes";
import { defaultGuides } from "@/lib/canvas/guides";
import { drawVariableStroke } from "@/lib/canvas/stroke-path";
import { selectionOutline } from "@/lib/canvas/selection";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";
import type { FillKind, SelectionCombine, StrokeAssist, TextAlign, TextObject } from "@/types/studio";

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
  const fillKind = useEditorStore((state) => state.fillKind);
  const fillTolerance = useEditorStore((state) => state.fillTolerance);
  const fillSampleAll = useEditorStore((state) => state.fillSampleAll);
  const fillGapClose = useEditorStore((state) => state.fillGapClose);
  const setFillKind = useEditorStore((state) => state.setFillKind);
  const setFillTolerance = useEditorStore((state) => state.setFillTolerance);
  const setFillSampleAll = useEditorStore((state) => state.setFillSampleAll);
  const setFillGapClose = useEditorStore((state) => state.setFillGapClose);
  const selectionCombine = useEditorStore((state) => state.selectionCombine);
  const setSelectionCombine = useEditorStore((state) => state.setSelectionCombine);
  const invertSelection = useEditorStore((state) => state.invertSelection);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const wandTolerance = useEditorStore((state) => state.wandTolerance);
  const setWandTolerance = useEditorStore((state) => state.setWandTolerance);
  const strokeAssist = useEditorStore((state) => state.strokeAssist);
  const strokeAssistAmount = useEditorStore((state) => state.strokeAssistAmount);
  const setStrokeAssist = useEditorStore((state) => state.setStrokeAssist);
  const setStrokeAssistAmount = useEditorStore((state) => state.setStrokeAssistAmount);
  const brushSettings = useEditorStore((state) => state.brushSettings);
  const setBrushSettings = useEditorStore((state) => state.setBrushSettings);
  const symmetry = useEditorStore((state) => state.symmetry);
  const setSymmetry = useEditorStore((state) => state.setSymmetry);
  const setMeasurements = useEditorStore((state) => state.setMeasurements);
  const setLookNotes = useEditorStore((state) => state.setLookNotes);
  const setGuides = useEditorStore((state) => state.setGuides);
  const fabricAssetId = useEditorStore((state) => state.fabricAssetId);
  const maskPaint = useEditorStore((state) => state.maskPaint);
  const setMaskPaint = useEditorStore((state) => state.setMaskPaint);
  const selectionMask = useEditorStore((state) => state.selectionMask);
  const color = useEditorStore((state) => state.color);
  const selectedText = documentState?.layers
    .flatMap((layer) => layer.objects)
    .find((object): object is TextObject => object.type === "text" && object.id === selectedObjectId);
  const perspective = documentState?.perspective;
  const brushLabel = isPaintBrushTool(tool)
    ? BRUSHES[brushId as keyof typeof BRUSHES]?.label ?? "Brush"
    : tool === "eraser"
      ? BRUSHES[brushId as keyof typeof BRUSHES]?.label ?? "Eraser"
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
      <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
        <Label>Stroke assist</Label>
        <div className="grid grid-cols-3 gap-1">
          {(["off", "steady", "predictive"] as StrokeAssist[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
                strokeAssist === mode ? "border-[#1c1917] bg-white" : "border-[#e4d9cc]"
              }`}
              onClick={() => setStrokeAssist(mode)}
            >
              {mode}
            </button>
          ))}
        </div>
        <Slider
          min={0}
          max={1}
          step={0.01}
          value={[strokeAssistAmount]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value;
            setStrokeAssistAmount(next ?? strokeAssistAmount);
          }}
        />
      </div>
      <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
        <Label>Brush spacing · {brushSettings.spacing.toFixed(2)}</Label>
        <Slider min={0.08} max={0.8} step={0.01} value={[brushSettings.spacing]} onValueChange={(value) => setBrushSettings({ spacing: (Array.isArray(value) ? value[0] : value) ?? brushSettings.spacing })} />
        <Label>Flow · {Math.round(brushSettings.flow * 100)}%</Label>
        <Slider min={0.1} max={1} step={0.01} value={[brushSettings.flow]} onValueChange={(value) => setBrushSettings({ flow: (Array.isArray(value) ? value[0] : value) ?? brushSettings.flow })} />
        <Label>Taper · {Math.round(brushSettings.taper * 100)}%</Label>
        <Slider min={0} max={0.6} step={0.01} value={[brushSettings.taper]} onValueChange={(value) => setBrushSettings({ taper: (Array.isArray(value) ? value[0] : value) ?? brushSettings.taper })} />
        <Label>Grain · {Math.round(brushSettings.grain * 100)}%</Label>
        <Slider min={0} max={1} step={0.01} value={[brushSettings.grain]} onValueChange={(value) => setBrushSettings({ grain: (Array.isArray(value) ? value[0] : value) ?? brushSettings.grain })} />
      </div>
      {(tool === "fill" || tool === "lasso-fill") ? (
        <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
          <Label>Fill</Label>
          <div className="grid grid-cols-4 gap-1">
            {(["solid", "linear", "radial", "fabric"] as FillKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
                  fillKind === kind ? "border-[#1c1917] bg-white" : "border-[#e4d9cc]"
                }`}
                onClick={() => setFillKind(kind)}
              >
                {kind}
              </button>
            ))}
          </div>
          <Label>Tolerance · {fillTolerance}</Label>
          <Slider min={1} max={255} step={1} value={[fillTolerance]} onValueChange={(value) => setFillTolerance((Array.isArray(value) ? value[0] : value) ?? fillTolerance)} />
          <Label>Gap close · {fillGapClose}</Label>
          <Slider min={0} max={12} step={1} value={[fillGapClose]} onValueChange={(value) => setFillGapClose((Array.isArray(value) ? value[0] : value) ?? fillGapClose)} />
          <Button variant={fillSampleAll ? "default" : "outline"} size="sm" className="w-full" onClick={() => setFillSampleAll(!fillSampleAll)}>
            {fillSampleAll ? "Sample all layers" : "Sample active layer"}
          </Button>
          {fillKind === "fabric" ? (
            <p className="text-xs text-[#8a8178]">
              {fabricAssetId ? "Fabric swatch is ready for ColorDrop and lasso fill." : "Select a reference image, then use it as fabric."}
            </p>
          ) : null}
        </div>
      ) : null}
      {tool === "mask" ? (
        <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
          <Label>Layer mask</Label>
          <div className="grid grid-cols-2 gap-1">
            <Button variant={maskPaint === "hide" ? "default" : "outline"} size="sm" onClick={() => setMaskPaint("hide")}>
              Hide
            </Button>
            <Button variant={maskPaint === "reveal" ? "default" : "outline"} size="sm" onClick={() => setMaskPaint("reveal")}>
              Reveal
            </Button>
          </div>
        </div>
      ) : null}
      {documentState?.guides && documentState.guides.kind !== "off" ? (
        <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
          <Label>Drawing guides</Label>
          <div className="grid grid-cols-2 gap-1">
            <Button
              variant={documentState.guides.snap ? "default" : "outline"}
              size="sm"
              onClick={() => setGuides({ snap: !documentState.guides!.snap })}
            >
              {documentState.guides.snap ? "Snap on" : "Snap off"}
            </Button>
            <Button
              variant={documentState.guides.locked ? "default" : "outline"}
              size="sm"
              onClick={() => setGuides({ locked: !documentState.guides!.locked })}
            >
              {documentState.guides.locked ? "Locked" : "Unlocked"}
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() =>
              setGuides({
                ...defaultGuides(documentState.width, documentState.height),
                kind: documentState.guides!.kind,
                visible: true,
              })
            }
          >
            Reset guides
          </Button>
        </div>
      ) : null}
      {(tool === "lasso" || tool === "select-rect" || tool === "wand" || selectionMask) ? (
        <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
          <Label>Selection</Label>
          <div className="grid grid-cols-3 gap-1">
            {(["replace", "add", "subtract"] as SelectionCombine[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`border px-1 py-1.5 text-[10px] tracking-[0.12em] uppercase ${
                  selectionCombine === mode ? "border-[#1c1917] bg-white" : "border-[#e4d9cc]"
                }`}
                onClick={() => setSelectionCombine(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
          {tool === "wand" ? (
            <>
              <Label>Wand tolerance · {wandTolerance}</Label>
              <Slider min={1} max={128} step={1} value={[wandTolerance]} onValueChange={(value) => setWandTolerance((Array.isArray(value) ? value[0] : value) ?? wandTolerance)} />
            </>
          ) : null}
          <div className="grid grid-cols-2 gap-1">
            <Button variant="outline" size="sm" onClick={invertSelection}>Invert</Button>
            <Button variant="outline" size="sm" onClick={clearSelection}>Deselect</Button>
            <Button
              variant="outline"
              size="sm"
              className="col-span-2"
              disabled={!selectionMask || !documentState}
              onClick={async () => {
                const store = useEditorStore.getState();
                if (!store.document || !store.selectionMask || !store.project) {
                  return;
                }
                const outline = selectionOutline(store.selectionMask, store.document.width, store.document.height);
                if (outline.length < 2) {
                  return;
                }
                const canvas = document.createElement("canvas");
                canvas.width = store.document.width;
                canvas.height = store.document.height;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                  return;
                }
                drawVariableStroke(
                  ctx,
                  outline.map((point) => ({ ...point, pressure: 0.8 })),
                  store.strokeWidth,
                  color,
                  store.opacity,
                  "source-over",
                  store.brushId,
                  false,
                  store.customBrushes,
                  store.brushSettings,
                );
                const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
                if (!blob) {
                  return;
                }
                const asset = await getPersistence().saveAsset(
                  {
                    id: createId(),
                    projectId: store.project.id,
                    name: "Outline",
                    mimeType: "image/png",
                    width: canvas.width,
                    height: canvas.height,
                    src: "",
                    createdAt: nowIso(),
                  },
                  blob,
                );
                store.upsertAsset(asset);
                store.addImage({
                  id: createId(),
                  type: "image",
                  assetId: asset.id,
                  kind: "selection",
                  x: 0,
                  y: 0,
                  width: canvas.width,
                  height: canvas.height,
                  rotation: 0,
                  opacity: 1,
                  locked: false,
                });
              }}
            >
              Draw outline
            </Button>
          </div>
        </div>
      ) : null}
      {symmetry.mode !== "off" ? (
        <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
          <Label>Symmetry origin</Label>
          <Slider min={0} max={documentState?.width ?? 1200} step={1} value={[symmetry.originX]} onValueChange={(value) => setSymmetry({ originX: (Array.isArray(value) ? value[0] : value) ?? symmetry.originX })} />
          <Slider min={0} max={documentState?.height ?? 1600} step={1} value={[symmetry.originY]} onValueChange={(value) => setSymmetry({ originY: (Array.isArray(value) ? value[0] : value) ?? symmetry.originY })} />
          {symmetry.mode === "free" ? (
            <>
              <Label>Angle · {Math.round(symmetry.angle)}°</Label>
              <Slider min={0} max={180} step={1} value={[symmetry.angle]} onValueChange={(value) => setSymmetry({ angle: (Array.isArray(value) ? value[0] : value) ?? symmetry.angle })} />
            </>
          ) : null}
          {symmetry.mode === "radial" ? (
            <>
              <Label>Sectors · {symmetry.sectors}</Label>
              <Slider min={2} max={16} step={1} value={[symmetry.sectors]} onValueChange={(value) => setSymmetry({ sectors: (Array.isArray(value) ? value[0] : value) ?? symmetry.sectors })} />
            </>
          ) : null}
        </div>
      ) : null}
      <div className="space-y-2 border border-[#e4d9cc] bg-[#fbf7f1] p-3">
        <Label>Fashion guides</Label>
        <Button
          variant={documentState?.measurements?.visible ? "default" : "outline"}
          size="sm"
          className="w-full"
          onClick={() => setMeasurements({ visible: !documentState?.measurements?.visible })}
        >
          {documentState?.measurements?.visible ? "Hide measurements" : "Show measurements"}
        </Button>
        {documentState?.measurements?.visible ? (
          <>
            <Label>Bust</Label>
            <Slider min={0} max={documentState.height} step={1} value={[documentState.measurements.bust]} onValueChange={(value) => setMeasurements({ bust: (Array.isArray(value) ? value[0] : value) ?? documentState.measurements!.bust })} />
            <Label>Waist</Label>
            <Slider min={0} max={documentState.height} step={1} value={[documentState.measurements.waist]} onValueChange={(value) => setMeasurements({ waist: (Array.isArray(value) ? value[0] : value) ?? documentState.measurements!.waist })} />
            <Label>Hip</Label>
            <Slider min={0} max={documentState.height} step={1} value={[documentState.measurements.hip]} onValueChange={(value) => setMeasurements({ hip: (Array.isArray(value) ? value[0] : value) ?? documentState.measurements!.hip })} />
            <Label>Hem</Label>
            <Slider min={0} max={documentState.height} step={1} value={[documentState.measurements.hem]} onValueChange={(value) => setMeasurements({ hem: (Array.isArray(value) ? value[0] : value) ?? documentState.measurements!.hem })} />
          </>
        ) : null}
        <Label>Look notes</Label>
        <textarea
          className="min-h-20 w-full border border-[#e4d9cc] bg-white p-2 text-xs"
          defaultValue={documentState?.lookNotes ?? ""}
          onBlur={(event) => setLookNotes(event.target.value)}
        />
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
