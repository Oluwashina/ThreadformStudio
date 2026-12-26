"use client";

import { curveTableValues, normalizeAdjustments } from "@/lib/canvas/adjustments";
import { DEFAULT_CURVE } from "@/lib/canvas/defaults";
import { useEditorStore } from "@/stores/editor-store";

export function LayerAdjustFilters() {
  const documentState = useEditorStore((state) => state.document);
  if (!documentState) {
    return null;
  }

  return (
    <svg aria-hidden className="pointer-events-none absolute h-0 w-0">
      {documentState.layers.map((layer) => {
        const adjustments = normalizeAdjustments(layer.adjustments);
        if (adjustments.curve.every((value, index) => value === DEFAULT_CURVE[index])) {
          return null;
        }
        const table = curveTableValues(adjustments.curve);
        return (
          <filter key={layer.id} id={`curve-${layer.id}`} colorInterpolationFilters="sRGB">
            <feComponentTransfer>
              <feFuncR type="table" tableValues={table} />
              <feFuncG type="table" tableValues={table} />
              <feFuncB type="table" tableValues={table} />
            </feComponentTransfer>
          </filter>
        );
      })}
    </svg>
  );
}
