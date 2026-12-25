import { paletteSuggestionResultSchema } from "@/lib/ai/palette-schema";
import type { PaletteSuggestionInput, PaletteSuggestionResult } from "@/lib/ai/fashion-assistant";

export async function requestPaletteSuggestion(
  input: PaletteSuggestionInput,
): Promise<PaletteSuggestionResult> {
  const response = await fetch("/api/ai/palette", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const payload = (await response.json()) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "Unable to suggest a palette.");
  }

  return paletteSuggestionResultSchema.parse(payload);
}
