"use client";

import { useEffect } from "react";
import { useEditorStore } from "@/stores/editor-store";
import type { DrawingTool } from "@/types/studio";

const TOOL_KEYS: Record<string, DrawingTool> = {
  v: "select",
  h: "pan",
  b: "brush",
  p: "pencil",
  n: "pen",
  w: "wash",
  s: "smudge",
  e: "eraser",
  l: "line",
  r: "rect",
  o: "ellipse",
  i: "eyedropper",
  g: "fill",
};

export function useEditorShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) {
        return;
      }

      const store = useEditorStore.getState();
      const meta = event.metaKey || event.ctrlKey;

      if (event.code === "Space") {
        event.preventDefault();
        store.setSpacePanning(true);
      }

      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          store.redo();
        } else {
          store.undo();
        }
      }

      if (meta && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (store.saveStatus !== "saving") {
          store.setSaveStatus("unsaved");
        }
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        store.deleteSelected();
      }

      if (!meta && event.key.toLowerCase() === "f") {
        store.toggleCanvasFlip();
      }

      if (!meta && TOOL_KEYS[event.key.toLowerCase()]) {
        store.setTool(TOOL_KEYS[event.key.toLowerCase()]);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        useEditorStore.getState().setSpacePanning(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);
}
