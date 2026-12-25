"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  PanelLeft,
  PanelRight,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { exportArtworkPng } from "@/lib/canvas/export-artwork";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

const SAVE_LABEL: Record<string, string> = {
  saved: "Saved",
  saving: "Saving",
  unsaved: "Unsaved changes",
  error: "Save failed",
};

export function TopToolbar() {
  const router = useRouter();
  const project = useEditorStore((state) => state.project);
  const variations = useEditorStore((state) => state.variations);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const zoom = useEditorStore((state) => state.zoom);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);
  const setZoom = useEditorStore((state) => state.setZoom);
  const toggleLeft = useEditorStore((state) => state.toggleLeft);
  const toggleRight = useEditorStore((state) => state.toggleRight);
  const hydrate = useEditorStore((state) => state.hydrate);
  const setVariations = useEditorStore((state) => state.setVariations);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#e4d9cc] bg-[#f7f1e8] px-3">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/" className="font-heading text-lg tracking-tight text-[#1c1917]">
          Threadform
        </Link>
        <span className="max-w-[220px] truncate text-sm text-[#5c564e]">{project?.name ?? "Untitled"}</span>
        <span className="text-[11px] tracking-[0.14em] text-[#8a8178] uppercase">
          {SAVE_LABEL[saveStatus]}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" onClick={undo} disabled={!canUndo()} aria-label="Undo">
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={redo} disabled={!canRedo()} aria-label="Redo">
          <Redo2 />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(Math.max(0.1, zoom - 0.1))} aria-label="Zoom out">
          <ZoomOut />
        </Button>
        <span className="w-12 text-center text-xs text-[#5c564e]">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(Math.min(4, zoom + 0.1))} aria-label="Zoom in">
          <ZoomIn />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            {variations.find((variation) => variation.id === project?.activeVariationId)?.name ?? "Variation"}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {variations.map((variation) => (
              <DropdownMenuItem
                key={variation.id}
                onClick={async () => {
                  if (!project) {
                    return;
                  }
                  const snapshot = await getPersistence().loadStudio(project.id, variation.id);
                  if (!snapshot) {
                    return;
                  }
                  const nextProject = { ...snapshot.project, activeVariationId: variation.id };
                  await getPersistence().updateProject(nextProject);
                  hydrate({ ...snapshot, project: nextProject });
                }}
              >
                {variation.name}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              onClick={async () => {
                if (!project) {
                  return;
                }
                const name = `Variation ${variations.length + 1}`;
                const created = await getPersistence().createVariation(
                  project.id,
                  name,
                  project.activeVariationId,
                );
                setVariations([...variations, created]);
              }}
            >
              Duplicate as variation
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => project && router.push(`/studio/${project.id}/moodboard`)}
        >
          Moodboard
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (!project) {
              return;
            }
            exportArtworkPng(`${project.name.replace(/\s+/g, "-").toLowerCase()}.png`);
          }}
        >
          <Download />
          Export
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={toggleLeft} aria-label="Toggle tools">
          <PanelLeft />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={toggleRight} aria-label="Toggle panels">
          <PanelRight />
        </Button>
      </div>
    </header>
  );
}
