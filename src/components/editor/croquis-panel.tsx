"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { addCroquisToCanvas, importImageToCanvas } from "@/lib/canvas/import-image";
import { CROQUIS_TEMPLATES } from "@/lib/croquis/templates";

export function CroquisPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewId, setPreviewId] = useState(CROQUIS_TEMPLATES[0]?.id ?? "");
  const preview = CROQUIS_TEMPLATES.find((template) => template.id === previewId) ?? CROQUIS_TEMPLATES[0];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-medium tracking-[0.18em] text-[#6f675e] uppercase">Croquis</h2>
        <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>
          Import
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) {
            return;
          }
          await importImageToCanvas(file, "croquis");
          event.target.value = "";
        }}
      />
      {preview ? (
        <div className="border border-[#e4d9cc] bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.src} alt={preview.name} className="mx-auto h-48 object-contain" />
          <p className="mt-2 text-sm text-[#1c1917]">{preview.name}</p>
          <p className="text-xs text-[#8a8178]">{preview.pose}</p>
          <Button
            className="mt-3 w-full"
            size="sm"
            onClick={() => void addCroquisToCanvas(preview.src, preview.name, preview.width, preview.height)}
          >
            Add to canvas
          </Button>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        {CROQUIS_TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => setPreviewId(template.id)}
            className={`border p-2 text-left ${previewId === template.id ? "border-[#1c1917]" : "border-[#e4d9cc]"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={template.src} alt="" className="h-20 w-full object-contain" />
            <span className="mt-1 block text-[11px] text-[#1c1917]">{template.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
