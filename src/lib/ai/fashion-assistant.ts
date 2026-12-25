/**
 * Optional AI services live behind this interface so future assistants
 * can suggest palettes, silhouettes, or copy without coupling to the canvas engine.
 */
export interface FashionAssistant {
  suggestPalette(input: { prompt: string }): Promise<string[]>;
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
