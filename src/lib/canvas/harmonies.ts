import { hexToHsl, hslToHex } from "@/lib/color";

export type HarmonyKind = "complementary" | "split" | "analogous" | "triad" | "tetrad";

export function harmonyColors(hex: string, kind: HarmonyKind): string[] {
  const { h, s, l } = hexToHsl(hex);
  const shift = (delta: number) => hslToHex(h + delta, s, l);
  if (kind === "complementary") {
    return [hex, shift(180)];
  }
  if (kind === "split") {
    return [hex, shift(150), shift(210)];
  }
  if (kind === "analogous") {
    return [shift(-30), hex, shift(30)];
  }
  if (kind === "triad") {
    return [hex, shift(120), shift(240)];
  }
  return [hex, shift(90), shift(180), shift(270)];
}
