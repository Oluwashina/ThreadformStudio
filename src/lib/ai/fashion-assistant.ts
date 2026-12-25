/**
 * Optional AI services live behind this interface so assistants
 * can suggest palettes, silhouettes, or copy without coupling to the canvas engine.
 */

export interface PaletteColorSuggestion {
  name: string;
  hex: string;
}

export interface PaletteSuggestionInput {
  prompt: string;
  projectName?: string;
  category?: string;
  existingColors?: string[];
  variation?: number;
}

export interface PaletteSuggestionResult {
  source: "ai" | "studio";
  title: string;
  colors: PaletteColorSuggestion[];
}

export interface FashionAssistant {
  suggestPalette(input: PaletteSuggestionInput): Promise<PaletteSuggestionResult>;
  describeLook(input: { projectName: string }): Promise<string>;
}

export const unavailableFashionAssistant: FashionAssistant = {
  async suggestPalette() {
    throw new Error("AI palette suggestions are not enabled in this studio.");
  },
  async describeLook() {
    throw new Error("AI look descriptions are not enabled in this studio.");
  },
};
