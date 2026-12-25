import { paletteSuggestionInputSchema } from "@/lib/ai/palette-schema";
import { isAiPaletteEnabled, suggestPalette } from "@/lib/ai/suggest-palette";

export async function GET() {
  return Response.json({
    aiEnabled: isAiPaletteEnabled(),
  });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a palette prompt as JSON." }, { status: 400 });
  }

  const parsed = paletteSuggestionInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Describe the palette you want." },
      { status: 400 },
    );
  }

  try {
    const suggestion = await suggestPalette(parsed.data);
    return Response.json(suggestion);
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unable to suggest a palette.",
      },
      { status: 500 },
    );
  }
}
