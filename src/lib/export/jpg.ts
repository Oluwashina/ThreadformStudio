import { downloadDataUrl } from "@/lib/export/png";

export function exportCanvasJpg(canvas: HTMLCanvasElement, filename: string, quality = 0.92): string {
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  downloadDataUrl(dataUrl, filename);
  return dataUrl;
}
