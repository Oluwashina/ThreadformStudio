"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Copy, Eye, EyeOff, Layers2, Lock, LockOpen, Plus, Trash2 } from "lucide-react";
import { LayerThumbnail } from "@/components/editor/layer-thumbnail";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { useEditorStore } from "@/stores/editor-store";
import { LAYER_BLEND_MODES } from "@/types/studio";

export function LayerPanel() {
  const documentState = useEditorStore((state) => state.document);
  const assets = useEditorStore((state) => state.assets);
  const activeLayerId = useEditorStore((state) => state.activeLayerId);
  const setActiveLayerId = useEditorStore((state) => state.setActiveLayerId);
  const addLayer = useEditorStore((state) => state.addLayer);
  const renameLayer = useEditorStore((state) => state.renameLayer);
  const deleteLayer = useEditorStore((state) => state.deleteLayer);
  const toggleLayerVisibility = useEditorStore((state) => state.toggleLayerVisibility);
  const toggleLayerLock = useEditorStore((state) => state.toggleLayerLock);
  const toggleLayerClip = useEditorStore((state) => state.toggleLayerClip);
  const toggleLayerAlphaLock = useEditorStore((state) => state.toggleLayerAlphaLock);
  const setLayerBlend = useEditorStore((state) => state.setLayerBlend);
  const setLayerAdjustments = useEditorStore((state) => state.setLayerAdjustments);
  const addLayerGroup = useEditorStore((state) => state.addLayerGroup);
  const assignLayerGroup = useEditorStore((state) => state.assignLayerGroup);
  const setLayerOpacity = useEditorStore((state) => state.setLayerOpacity);
  const reorderLayer = useEditorStore((state) => state.reorderLayer);
  const duplicateLayer = useEditorStore((state) => state.duplicateLayer);
  const mergeLayerDown = useEditorStore((state) => state.mergeLayerDown);
  const clearLayer = useEditorStore((state) => state.clearLayer);
  const copyLayer = useEditorStore((state) => state.copyLayer);
  const pasteLayer = useEditorStore((state) => state.pasteLayer);
  const layerClipboard = useEditorStore((state) => state.layerClipboard);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!documentState) {
    return null;
  }

  const layers = [...documentState.layers].reverse();

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Layers</h2>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={addLayerGroup}>
            Group
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => addLayer("drawing")} aria-label="Add layer">
            <Plus />
          </Button>
        </div>
      </div>
      <div className="space-y-1">
        {layers.map((layer) => {
          const active = layer.id === activeLayerId;
          return (
            <div
              key={layer.id}
              className={`border px-2 py-2 ${active ? "border-[#1c1917] bg-white" : "border-[#e4d9cc] bg-[#fbf7f1]"}`}
            >
              <div className="flex items-start gap-2">
                <LayerThumbnail
                  layer={layer}
                  assets={assets}
                  width={documentState.width}
                  height={documentState.height}
                />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setActiveLayerId(layer.id)}
                    onDoubleClick={() => setEditingId(layer.id)}
                  >
                    {editingId === layer.id ? (
                      <Input
                        autoFocus
                        defaultValue={layer.name}
                        onBlur={(event) => {
                          renameLayer(layer.id, event.target.value.trim() || layer.name);
                          setEditingId(null);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.currentTarget.blur();
                          }
                        }}
                      />
                    ) : (
                      <>
                        <p className="truncate text-sm text-[#1c1917]">{layer.name}</p>
                        <p className="text-[10px] tracking-[0.16em] text-[#8a8178] uppercase">{layer.kind}</p>
                      </>
                    )}
                  </button>
                  <div className="mt-1 flex items-center gap-0.5">
                    <Button variant="ghost" size="icon-xs" onClick={() => toggleLayerVisibility(layer.id)}>
                      {layer.visible ? <Eye /> : <EyeOff />}
                    </Button>
                    <Button variant="ghost" size="icon-xs" onClick={() => toggleLayerLock(layer.id)}>
                      {layer.locked ? <Lock /> : <LockOpen />}
                    </Button>
                    {documentState.layers[0]?.id !== layer.id ? (
                      <Button
                        variant={layer.clipped ? "default" : "ghost"}
                        size="icon-xs"
                        aria-label="Clip to layer below"
                        title="Clip to layer below"
                        onClick={() => toggleLayerClip(layer.id)}
                      >
                        <Layers2 />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
              {active ? (
                <div className="mt-2 space-y-2">
                  <Slider
                    min={0}
                    max={1}
                    step={0.01}
                    value={[layer.opacity]}
                    onValueChange={(value) => {
                      const next = Array.isArray(value) ? value[0] : value;
                      setLayerOpacity(layer.id, next ?? layer.opacity);
                    }}
                  />
                  <select
                    className="w-full border border-[#e4d9cc] bg-white px-2 py-1 text-xs"
                    value={layer.blendMode}
                    onChange={(event) => setLayerBlend(layer.id, event.target.value as typeof layer.blendMode)}
                  >
                    {LAYER_BLEND_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                  <select
                    className="w-full border border-[#e4d9cc] bg-white px-2 py-1 text-xs"
                    value={layer.groupId ?? ""}
                    onChange={(event) => assignLayerGroup(layer.id, event.target.value || null)}
                  >
                    <option value="">No group</option>
                    {documentState.groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                  <Slider
                    min={-0.5}
                    max={0.5}
                    step={0.01}
                    value={[layer.adjustments?.brightness ?? 0]}
                    onValueChange={(value) =>
                      setLayerAdjustments(layer.id, { brightness: (Array.isArray(value) ? value[0] : value) ?? 0 })
                    }
                  />
                  <Slider
                    min={-0.5}
                    max={0.5}
                    step={0.01}
                    value={[layer.adjustments?.contrast ?? 0]}
                    onValueChange={(value) =>
                      setLayerAdjustments(layer.id, { contrast: (Array.isArray(value) ? value[0] : value) ?? 0 })
                    }
                  />
                  <div className="grid grid-cols-2 gap-1">
                    <Button
                      variant={layer.adjustments?.invert ? "default" : "outline"}
                      size="sm"
                      onClick={() => setLayerAdjustments(layer.id, { invert: !layer.adjustments?.invert })}
                    >
                      Invert
                    </Button>
                    <Button
                      variant={layer.adjustments?.grayscale ? "default" : "outline"}
                      size="sm"
                      onClick={() => setLayerAdjustments(layer.id, { grayscale: !layer.adjustments?.grayscale })}
                    >
                      Gray
                    </Button>
                  </div>
                  <Button
                    variant={layer.alphaLocked ? "default" : "outline"}
                    size="sm"
                    className="w-full"
                    onClick={() => toggleLayerAlphaLock(layer.id)}
                  >
                    {layer.alphaLocked ? "Alpha locked" : "Alpha lock"}
                  </Button>
                  <div className="grid grid-cols-2 gap-1">
                    <Button variant="outline" size="sm" onClick={() => duplicateLayer(layer.id)}>
                      Duplicate
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => mergeLayerDown(layer.id)}>
                      Merge down
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => copyLayer(layer.id)}>
                      <Copy />
                      Copy
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => pasteLayer()} disabled={!layerClipboard}>
                      Paste
                    </Button>
                    <Button variant="outline" size="sm" className="col-span-2" onClick={() => clearLayer(layer.id)}>
                      Clear layer
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-xs" onClick={() => reorderLayer(layer.id, "up")}>
                        <ChevronUp />
                      </Button>
                      <Button variant="ghost" size="icon-xs" onClick={() => reorderLayer(layer.id, "down")}>
                        <ChevronDown />
                      </Button>
                    </div>
                    <Button variant="ghost" size="icon-xs" onClick={() => deleteLayer(layer.id)}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
