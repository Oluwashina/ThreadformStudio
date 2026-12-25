import { z } from "zod";
import { normalizeHex } from "@/lib/color";

const hexSchema = z
  .string()
  .trim()
  .refine((value) => normalizeHex(value) !== null, "Use a valid hex color.")
  .transform((value) => normalizeHex(value) ?? value);

export const paletteSuggestionInputSchema = z.object({
  prompt: z.string().trim().min(2, "Describe the mood, fabric, or collection.").max(280),
  projectName: z.string().trim().max(120).optional(),
  category: z.string().trim().max(40).optional(),
  existingColors: z.array(hexSchema).max(24).optional(),
  variation: z.number().int().min(0).max(40).optional(),
});

export const paletteColorSuggestionSchema = z.object({
  name: z.string().trim().min(1).max(40),
  hex: hexSchema,
});

export const paletteSuggestionResultSchema = z.object({
  source: z.enum(["ai", "studio"]),
  title: z.string().trim().min(1).max(80),
  colors: z.array(paletteColorSuggestionSchema).min(4).max(8),
});

export type PaletteSuggestionRequest = z.infer<typeof paletteSuggestionInputSchema>;
