"use client";

import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/stores/editor-store";

export function StudioHints() {
  const hintsOpen = useEditorStore((state) => state.hintsOpen);
  const setHintsOpen = useEditorStore((state) => state.setHintsOpen);

  if (!hintsOpen) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1c1917]/35 p-4">
      <div className="w-full max-w-md space-y-3 border border-[#e0d4c6] bg-[#f6f0e7] p-5">
        <h2 className="font-heading text-2xl text-[#1c1917]">Studio shortcuts</h2>
        <ul className="space-y-1 text-sm text-[#5c564e]">
          <li>Space or two fingers to pan. Pinch to zoom.</li>
          <li>Two-finger tap undoes. Three-finger tap redoes.</li>
          <li>B brush, E eraser, G fill, Q lasso, T text, 0 fit canvas.</li>
          <li>Hold a stroke to snap a QuickShape. Cmd/Ctrl+A selects all.</li>
        </ul>
        <Button className="w-full" onClick={() => setHintsOpen(false)}>
          Start drawing
        </Button>
      </div>
    </div>
  );
}
