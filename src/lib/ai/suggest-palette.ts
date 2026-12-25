import type { PaletteSuggestionInput, PaletteSuggestionResult } from "@/lib/ai/fashion-assistant";
import { getOpenAiPaletteConfig, suggestOpenAiPalette } from "@/lib/ai/openai-palette";
import { suggestStudioPalette } from "@/lib/ai/studio-palettes";

export async function suggestPalette(input: PaletteSuggestionInput): Promise<PaletteSuggestionResult> {
  const config = getOpenAiPaletteConfig();
  if (!config) {
    return suggestStudioPalette(input);
  }

  try {
    return await suggestOpenAiPalette(input, config);
  } catch {
    return suggestStudioPalette(input);
  }
}

export function isAiPaletteEnabled(): boolean {
  return getOpenAiPaletteConfig() !== null;
}
