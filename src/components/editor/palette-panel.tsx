"use client";

import { useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { ColorPicker } from "@/components/editor/color-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PaletteSuggestionResult } from "@/lib/ai/fashion-assistant";
import { requestPaletteSuggestion } from "@/lib/ai/request-palette";
import { extractPaletteFromImage } from "@/lib/canvas/extract-palette";
import { harmonyColors, type HarmonyKind } from "@/lib/canvas/harmonies";
import { isHexColor, normalizeHex } from "@/lib/color";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

export function PalettePanel() {
  const color = useEditorStore((state) => state.color);
  const setColor = useEditorStore((state) => state.setColor);
  const recentColors = useEditorStore((state) => state.recentColors);
  const palettes = useEditorStore((state) => state.palettes);
  const setPalettes = useEditorStore((state) => state.setPalettes);
  const project = useEditorStore((state) => state.project);
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const hex = hexDraft ?? color;
  const [paletteName, setPaletteName] = useState("Studio palette");
  const [prompt, setPrompt] = useState("");
  const [suggestion, setSuggestion] = useState<PaletteSuggestionResult | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [variation, setVariation] = useState(0);

  const activePalette = palettes[0];

  const persistPalettes = async (next: typeof palettes) => {
    setPalettes(next);
    const persistence = getPersistence();
    for (const palette of next) {
      await persistence.savePalette(palette);
    }
    useEditorStore.getState().setSaveStatus("unsaved");
  };

  const addColors = async (incoming: string[]) => {
    const normalized = incoming
      .map((value) => normalizeHex(value))
      .filter((value): value is string => Boolean(value));
    if (normalized.length === 0) {
      return;
    }

    const timestamp = nowIso();
    if (!activePalette) {
      await persistPalettes([
        {
          id: createId(),
          name: paletteName,
          colors: [...new Set(normalized)],
          projectId: project?.id ?? null,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ]);
      return;
    }

    const nextColors = [...activePalette.colors];
    for (const value of normalized) {
      if (!nextColors.includes(value)) {
        nextColors.push(value);
      }
    }

    if (nextColors.length === activePalette.colors.length) {
      return;
    }

    await persistPalettes(
      palettes.map((palette, index) =>
        index === 0 ? { ...palette, colors: nextColors, updatedAt: timestamp } : palette,
      ),
    );
  };

  const addColor = async () => {
    await addColors([normalizeHex(hex) ?? color]);
  };

  const suggestPalette = async () => {
    const nextPrompt = prompt.trim() || project?.name || "fashion illustration palette";
    setSuggesting(true);
    setSuggestionError(null);
    try {
      const nextVariation = suggestion ? variation + 1 : 0;
      const result = await requestPaletteSuggestion({
        prompt: nextPrompt,
        projectName: project?.name,
        category: project?.category,
        existingColors: activePalette?.colors,
        variation: nextVariation,
      });
      setVariation(nextVariation);
      setSuggestion(result);
      if (!prompt.trim()) {
        setPrompt(nextPrompt);
      }
    } catch (error) {
      setSuggestionError(error instanceof Error ? error.message : "Unable to suggest a palette.");
    } finally {
      setSuggesting(false);
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Color</h2>
      <ColorPicker />
      <div className="flex items-center gap-2">
        <span className="size-8 border border-[#e4d9cc]" style={{ background: color }} />
        <Input
          value={hex}
          onChange={(event) => setHexDraft(event.target.value)}
          onBlur={() => {
            if (isHexColor(hex)) {
              const normalized = normalizeHex(hex);
              if (normalized) {
                setColor(normalized);
              }
            }
            setHexDraft(null);
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-1">
        {(["complementary", "split", "analogous", "triad", "tetrad"] as HarmonyKind[]).map((kind) => (
          <Button key={kind} variant="outline" size="sm" onClick={() => void addColors(harmonyColors(color, kind))}>
            {kind}
          </Button>
        ))}
      </div>
      <div className="flex gap-1">
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => {
            const blob = new Blob([JSON.stringify(activePalette ?? { name: paletteName, colors: [color] }, null, 2)], {
              type: "application/json",
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "threadform-palette.json";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Export
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "application/json,image/png,image/jpeg,image/webp";
            input.onchange = async () => {
              const file = input.files?.[0];
              if (!file) {
                return;
              }
              if (file.type.startsWith("image/")) {
                const src = URL.createObjectURL(file);
                const image = new Image();
                image.onload = () => {
                  void addColors(extractPaletteFromImage(image));
                  URL.revokeObjectURL(src);
                };
                image.src = src;
                return;
              }
              const parsed = JSON.parse(await file.text()) as { colors?: string[] };
              if (parsed.colors) {
                void addColors(parsed.colors);
              }
            };
            input.click();
          }}
        >
          Import
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {recentColors.map((swatch) => (
          <button
            key={swatch}
            type="button"
            className="size-6 border border-[#d9cfc2]"
            style={{ background: swatch }}
            onClick={() => {
              setColor(swatch);
              setHexDraft(null);
            }}
            aria-label={`Recent ${swatch}`}
          />
        ))}
      </div>
      <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Palette</h2>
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
              setHexDraft(null);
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

      <div className="space-y-3 border-t border-[#e0d4c6] pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Suggest palette</h3>
          <Sparkles className="size-3.5 text-[#8a8178]" />
        </div>
        <Textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Dusty rose resort evening, dry linen"
          aria-label="Palette mood"
        />
        <Button className="w-full" variant="outline" disabled={suggesting} onClick={() => void suggestPalette()}>
          {suggesting ? "Suggesting" : suggestion ? "Suggest another" : "Suggest colors"}
        </Button>
        {suggestionError ? <p className="text-xs text-destructive">{suggestionError}</p> : null}
        {suggestion ? (
          <div className="space-y-3">
            <div>
              <p className="font-heading text-xl text-[#1c1917]">{suggestion.title}</p>
              <p className="text-[11px] tracking-[0.14em] text-[#8a8178] uppercase">
                {suggestion.source === "ai" ? "AI suggestion" : "Studio suggestion"}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {suggestion.colors.map((swatch) => (
                <button
                  key={`${swatch.hex}-${swatch.name}`}
                  type="button"
                  className="border border-[#e4d9cc] bg-[#fbf7f1] p-1.5 text-left"
                  onClick={() => {
                    setColor(swatch.hex);
                    setHexDraft(null);
                  }}
                >
                  <span className="block h-10 border border-[#d9cfc2]" style={{ background: swatch.hex }} />
                  <span className="mt-1 block truncate text-[11px] text-[#1c1917]">{swatch.name}</span>
                </button>
              ))}
            </div>
            <Button
              className="w-full"
              size="sm"
              onClick={() => void addColors(suggestion.colors.map((swatch) => swatch.hex))}
            >
              Add all to palette
            </Button>
          </div>
        ) : (
          <p className="text-xs text-[#8a8178]">
            Describe a mood, fabric, or collection. Suggestions stay optional until you add them.
          </p>
        )}
      </div>
    </section>
  );
}
