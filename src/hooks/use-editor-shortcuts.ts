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
  c: "charcoal",
  w: "wash",
  s: "smudge",
  e: "eraser",
  l: "line",
  r: "rect",
  o: "ellipse",
  i: "eyedropper",
  g: "fill",
  t: "text",
  q: "lasso",
  u: "wand",
  a: "select-rect",
  k: "transform",
  j: "lasso-fill",
  y: "liquify",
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

      if (meta && event.key.toLowerCase() === "a") {
        event.preventDefault();
        store.selectAll();
      }

      if (meta && event.key.toLowerCase() === "d" && event.shiftKey) {
        event.preventDefault();
        store.clearSelection();
      }

      if (!meta && event.key === "0") {
        store.requestFit();
      }

      if (!meta && event.key.toLowerCase() === "f") {
        store.toggleCanvasFlip();
      }

      if (!meta && event.key.toLowerCase() === "m") {
        const order = ["off", "vertical", "horizontal", "quad", "free", "radial"] as const;
        const index = order.indexOf(store.symmetry.mode);
        store.setSymmetry(order[(index + 1) % order.length]);
      }

      if (meta && event.key.toLowerCase() === "d" && !event.shiftKey) {
        if (store.activeLayerId) {
          event.preventDefault();
          store.duplicateLayer(store.activeLayerId);
        }
      }

      if (meta && event.key.toLowerCase() === "c" && store.activeLayerId) {
        event.preventDefault();
        store.copyLayer(store.activeLayerId);
      }

      if (meta && event.key.toLowerCase() === "v") {
        event.preventDefault();
        store.pasteLayer();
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
