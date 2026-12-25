import { paletteSuggestionResultSchema } from "@/lib/ai/palette-schema";
import type { PaletteSuggestionInput, PaletteSuggestionResult } from "@/lib/ai/fashion-assistant";

interface OpenAiPaletteConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function getOpenAiPaletteConfig(): OpenAiPaletteConfig | null {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  return {
    apiKey,
    baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, ""),
    model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
  };
}

export async function suggestOpenAiPalette(
  input: PaletteSuggestionInput,
  config: OpenAiPaletteConfig,
): Promise<PaletteSuggestionResult> {
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a fashion colorist for an illustration studio. Return JSON only with keys title and colors. colors must be an array of 6 objects with name and hex. Use fashion-ready, wearable colors. Hex values must be 6-digit lowercase.",
        },
        {
          role: "user",
          content: JSON.stringify({
            prompt: input.prompt,
            projectName: input.projectName ?? null,
            category: input.category ?? null,
            existingColors: input.existingColors ?? [],
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error("The palette model could not complete this request.");
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("The palette model returned an empty suggestion.");
  }

  const parsed = paletteSuggestionResultSchema.parse({
    source: "ai",
    ...JSON.parse(content),
  });

  return parsed;
}
