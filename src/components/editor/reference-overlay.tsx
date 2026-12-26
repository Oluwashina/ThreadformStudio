"use client";

import { useEditorStore } from "@/stores/editor-store";

export function ReferenceOverlay() {
  const overlay = useEditorStore((state) => state.referenceOverlay);
  if (!overlay?.visible) {
    return null;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={overlay.src}
      alt="Reference overlay"
      className="pointer-events-none absolute top-4 right-4 z-10 max-h-[42%] max-w-[36%] border border-[#e0d4c6] object-contain"
      style={{ opacity: overlay.opacity }}
    />
  );
}
