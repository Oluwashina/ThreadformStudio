import type {
  PaletteColorSuggestion,
  PaletteSuggestionInput,
  PaletteSuggestionResult,
} from "@/lib/ai/fashion-assistant";

interface StudioPalette {
  id: string;
  title: string;
  keywords: string[];
  colors: PaletteColorSuggestion[];
}

const STUDIO_PALETTES: StudioPalette[] = [
  {
    id: "resort-dusk",
    title: "Resort dusk",
    keywords: ["resort", "evening", "dusk", "vacation", "linen", "rose", "sunset"],
    colors: [
      { name: "Warm sand", hex: "#d8c3a5" },
      { name: "Clay rose", hex: "#b76e62" },
      { name: "Dusty coral", hex: "#c98474" },
      { name: "Olive leaf", hex: "#6d6a4f" },
      { name: "Ink tide", hex: "#2c3338" },
      { name: "Shell white", hex: "#f4efe6" },
    ],
  },
  {
    id: "atelier-noir",
    title: "Atelier noir",
    keywords: ["noir", "evening", "black", "tailoring", "tuxedo", "night", "gallery"],
    colors: [
      { name: "Gallery black", hex: "#1c1917" },
      { name: "Charcoal wool", hex: "#3f3a34" },
      { name: "Pewter", hex: "#8a8178" },
      { name: "Bone", hex: "#e8dfd2" },
      { name: "Oxblood", hex: "#6e2f2a" },
      { name: "Antique gold", hex: "#b08958" },
    ],
  },
  {
    id: "bridal-veil",
    title: "Bridal veil",
    keywords: ["bridal", "wedding", "ivory", "veil", "pearl", "ceremony", "white"],
    colors: [
      { name: "Ivory silk", hex: "#f6f0e6" },
      { name: "Pearl", hex: "#e7ddd0" },
      { name: "Champagne", hex: "#d9c3a3" },
      { name: "Blush veil", hex: "#e4c4bc" },
      { name: "Soft stone", hex: "#b7aa9c" },
      { name: "Ink script", hex: "#3a332c" },
    ],
  },
  {
    id: "coastal-denim",
    title: "Coastal denim",
    keywords: ["denim", "coastal", "navy", "casual", "weekend", "stripe", "sea"],
    colors: [
      { name: "Washed indigo", hex: "#3d5270" },
      { name: "Harbor navy", hex: "#243044" },
      { name: "Sea glass", hex: "#8aa8a1" },
      { name: "Driftwood", hex: "#b7a48c" },
      { name: "Foam", hex: "#eef3f1" },
      { name: "Rope", hex: "#8c7358" },
    ],
  },
  {
    id: "winter-wool",
    title: "Winter wool",
    keywords: ["winter", "wool", "coat", "cold", "tailoring", "camel", "forest"],
    colors: [
      { name: "Camel hair", hex: "#b08968" },
      { name: "Peat", hex: "#4a3b30" },
      { name: "Forest shadow", hex: "#314038" },
      { name: "Heather", hex: "#8d7d86" },
      { name: "Frost", hex: "#ece7e1" },
      { name: "Ink stitch", hex: "#221e1b" },
    ],
  },
  {
    id: "tropical-market",
    title: "Tropical market",
    keywords: ["tropical", "market", "print", "summer", "fruit", "bright", "vacation"],
    colors: [
      { name: "Papaya", hex: "#e08a4f" },
      { name: "Palm", hex: "#3f6b4f" },
      { name: "Hibiscus", hex: "#c24b5a" },
      { name: "Mango cream", hex: "#f0d7a4" },
      { name: "Lagoon", hex: "#2f6f78" },
      { name: "Coconut", hex: "#f7f1e6" },
    ],
  },
  {
    id: "quiet-pastel",
    title: "Quiet pastel",
    keywords: ["pastel", "soft", "spring", "daywear", "romantic", "light", "powder"],
    colors: [
      { name: "Powder blue", hex: "#c5d4de" },
      { name: "Petal", hex: "#e7c9c6" },
      { name: "Pistachio", hex: "#c9d4b8" },
      { name: "Butter", hex: "#efe0b8" },
      { name: "Lilac dust", hex: "#cfc4d6" },
      { name: "Warm chalk", hex: "#f7f3ec" },
    ],
  },
  {
    id: "earth-dye",
    title: "Earth dye",
    keywords: ["earth", "natural", "dye", "clay", "textile", "craft", "terracotta", "linen"],
    colors: [
      { name: "Terracotta", hex: "#b45a3c" },
      { name: "Ochre", hex: "#c4923a" },
      { name: "Umber", hex: "#6b4a32" },
      { name: "Sage dye", hex: "#7d8a68" },
      { name: "Raw cloth", hex: "#e6d7c3" },
      { name: "Walnut", hex: "#3d2c24" },
    ],
  },
  {
    id: "metallic-night",
    title: "Metallic night",
    keywords: ["metallic", "gold", "silver", "night", "party", "shine", "evening"],
    colors: [
      { name: "Soft gold", hex: "#c6a36a" },
      { name: "Champagne metal", hex: "#e4d3b0" },
      { name: "Gunmetal", hex: "#4d5258" },
      { name: "Midnight", hex: "#1d2430" },
      { name: "Rose metal", hex: "#b7847a" },
      { name: "Mirror", hex: "#f3eee6" },
    ],
  },
  {
    id: "garden-party",
    title: "Garden party",
    keywords: ["garden", "floral", "party", "tea", "green", "romantic", "day"],
    colors: [
      { name: "Leaf", hex: "#5f7a4e" },
      { name: "Peony", hex: "#d48a96" },
      { name: "Cream tea", hex: "#f3ead8" },
      { name: "Wicker", hex: "#c2a57a" },
      { name: "Herb", hex: "#8ea07a" },
      { name: "Trellis", hex: "#3c4036" },
    ],
  },
];

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

function hashPrompt(value: string): number {
  let hash = 0;
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

export function suggestStudioPalette(input: PaletteSuggestionInput): PaletteSuggestionResult {
  const tokens = new Set(
    tokenize([input.prompt, input.projectName, input.category].filter(Boolean).join(" ")),
  );

  const ranked = STUDIO_PALETTES.map((palette) => ({
    palette,
    score: palette.keywords.reduce((sum, keyword) => sum + (tokens.has(keyword) ? 1 : 0), 0),
  })).sort((left, right) => right.score - left.score || left.palette.id.localeCompare(right.palette.id));

  const pool = ranked.slice(0, 4).map((item) => item.palette);
  const variation = input.variation ?? 0;
  const chosen = pool[(hashPrompt(input.prompt) + variation) % pool.length] ?? STUDIO_PALETTES[0];

  return {
    source: "studio",
    title: chosen.title,
    colors: chosen.colors,
  };
}
