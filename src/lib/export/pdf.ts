function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function canvasToPdf(canvas: HTMLCanvasElement, title: string): Blob {
  const jpeg = canvas.toDataURL("image/jpeg", 0.92);
  const image = dataUrlToBytes(jpeg);
  const width = canvas.width;
  const height = canvas.height;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let position = 0;

  const push = (value: string | Uint8Array) => {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(bytes);
    position += bytes.length;
  };

  const mark = () => {
    offsets.push(position);
  };

  push("%PDF-1.4\n");
  mark();
  push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
  mark();
  push("2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n");
  mark();
  push(`3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >> endobj\n`);
  const content = `q ${width} 0 0 ${height} 0 0 cm /Im0 Do Q`;
  mark();
  push(`4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj\n`);
  mark();
  push(`5 0 obj << /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >> stream\n`);
  push(image);
  push("\nendstream endobj\n");
  const xref = position;
  push(`xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n `)
    .join("\n")}\n`);
  push(`trailer << /Size 6 /Root 1 0 R /Info << /Title (${title.replace(/[()]/g, "")}) >> >>\nstartxref\n${xref}\n%%EOF`);

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
