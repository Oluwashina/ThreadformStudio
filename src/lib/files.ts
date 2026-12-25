const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function isAllowedImage(file: File): boolean {
  return ALLOWED_TYPES.has(file.type);
}

export async function readImageFile(file: File): Promise<{
  src: string;
  width: number;
  height: number;
}> {
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });

  const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error("Unable to load image."));
    image.src = src;
  });

  return { src, ...size };
}
