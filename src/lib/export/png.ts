import type Konva from "konva";

export interface PngExportOptions {
  pixelRatio?: number;
  mimeType?: "image/png";
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

export function exportStageToPng(
  stage: Konva.Stage,
  filename: string,
  options: PngExportOptions = {},
): string {
  const dataUrl = stage.toDataURL({
    pixelRatio: options.pixelRatio ?? 1,
    mimeType: options.mimeType ?? "image/png",
  });
  downloadDataUrl(dataUrl, filename);
  return dataUrl;
}

export async function exportDomNodeToPng(
  node: HTMLElement,
  filename: string,
  width: number,
  height: number,
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create export canvas.");
  }

  context.fillStyle = "#f4efe6";
  context.fillRect(0, 0, width, height);

  const images = Array.from(node.querySelectorAll<HTMLImageElement>("img[data-export-image]"));
  for (const image of images) {
    const rect = image.getBoundingClientRect();
    const parent = node.getBoundingClientRect();
    context.drawImage(
      image,
      rect.left - parent.left,
      rect.top - parent.top,
      rect.width,
      rect.height,
    );
  }

  const notes = Array.from(node.querySelectorAll<HTMLElement>("[data-export-note]"));
  context.fillStyle = "#1c1917";
  context.font = "16px Georgia, serif";
  for (const note of notes) {
    const rect = note.getBoundingClientRect();
    const parent = node.getBoundingClientRect();
    wrapText(
      context,
      note.innerText,
      rect.left - parent.left + 12,
      rect.top - parent.top + 28,
      rect.width - 24,
      22,
    );
  }

  const swatches = Array.from(node.querySelectorAll<HTMLElement>("[data-export-swatch]"));
  for (const swatch of swatches) {
    const rect = swatch.getBoundingClientRect();
    const parent = node.getBoundingClientRect();
    context.fillStyle = swatch.dataset.color ?? "#1c1917";
    context.fillRect(rect.left - parent.left, rect.top - parent.top, rect.width, rect.height);
  }

  const dataUrl = canvas.toDataURL("image/png");
  downloadDataUrl(dataUrl, filename);
  return dataUrl;
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const words = text.split(/\s+/);
  let line = "";
  let cursorY = y;

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (context.measureText(test).width > maxWidth && line) {
      context.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = test;
    }
  }

  if (line) {
    context.fillText(line, x, cursorY);
  }
}
