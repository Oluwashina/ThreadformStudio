"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isHexColor, normalizeHex } from "@/lib/color";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

export function PalettePanel() {
  const color = useEditorStore((state) => state.color);
  const setColor = useEditorStore((state) => state.setColor);
  const palettes = useEditorStore((state) => state.palettes);
  const setPalettes = useEditorStore((state) => state.setPalettes);
  const project = useEditorStore((state) => state.project);
  const [hex, setHex] = useState(color);
  const [paletteName, setPaletteName] = useState("Studio palette");

  const activePalette = palettes[0];

  const persistPalettes = async (next: typeof palettes) => {
    setPalettes(next);
    const persistence = getPersistence();
    for (const palette of next) {
      await persistence.savePalette(palette);
    }
    useEditorStore.getState().setSaveStatus("unsaved");
  };

  const addColor = async () => {
    const normalized = normalizeHex(hex) ?? color;
    const timestamp = nowIso();
    if (!activePalette) {
      await persistPalettes([
        {
          id: createId(),
          name: paletteName,
          colors: [normalized],
          projectId: project?.id ?? null,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ]);
      return;
    }

    if (activePalette.colors.includes(normalized)) {
      return;
    }

    await persistPalettes(
      palettes.map((palette, index) =>
        index === 0
          ? { ...palette, colors: [...palette.colors, normalized], updatedAt: timestamp }
          : palette,
      ),
    );
  };

  return (
    <section className="space-y-3">
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Palette</h2>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={normalizeHex(color) ?? "#1c1917"}
          onChange={(event) => {
            setColor(event.target.value);
            setHex(event.target.value);
          }}
          className="h-8 w-10 cursor-pointer border border-[#e4d9cc] bg-transparent"
          aria-label="Color picker"
        />
        <Input
          value={hex}
          onChange={(event) => setHex(event.target.value)}
          onBlur={() => {
            if (isHexColor(hex)) {
              const normalized = normalizeHex(hex);
              if (normalized) {
                setColor(normalized);
                setHex(normalized);
              }
            } else {
              setHex(color);
            }
          }}
        />
      </div>
      <div className="flex gap-2">
        <Input value={paletteName} onChange={(event) => setPaletteName(event.target.value)} />
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (!activePalette) {
              return;
            }
            await persistPalettes(
              palettes.map((palette, index) =>
                index === 0 ? { ...palette, name: paletteName, updatedAt: nowIso() } : palette,
              ),
            );
          }}
        >
          Name
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(activePalette?.colors ?? []).map((swatch) => (
          <button
            key={swatch}
            type="button"
            className="size-7 border border-[#d9cfc2]"
            style={{ background: swatch }}
            onClick={() => {
              setColor(swatch);
              setHex(swatch);
            }}
            aria-label={`Use ${swatch}`}
          />
        ))}
        <Button variant="outline" size="icon-sm" onClick={() => void addColor()} aria-label="Add color">
          <Plus />
        </Button>
      </div>
      {activePalette ? (
        <div className="flex items-center justify-between text-xs text-[#6f675e]">
          <span>{activePalette.name}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={async () => {
              await getPersistence().deletePalette(activePalette.id);
              setPalettes(palettes.filter((palette) => palette.id !== activePalette.id));
            }}
          >
            <Trash2 />
          </Button>
        </div>
      ) : (
        <p className="text-xs text-[#8a8178]">Add a color to start a project palette.</p>
      )}
      {palettes.length > 1 ? (
        <div className="space-y-1">
          <p className="text-[11px] tracking-[0.16em] text-[#8a8178] uppercase">Reusable palettes</p>
          {palettes.slice(1).map((palette) => (
            <button
              key={palette.id}
              type="button"
              className="block w-full border border-[#e4d9cc] px-2 py-1 text-left text-xs"
              onClick={() => setPalettes([palette, ...palettes.filter((item) => item.id !== palette.id)])}
            >
              {palette.name}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
