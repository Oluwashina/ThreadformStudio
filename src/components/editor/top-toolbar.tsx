"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  FlipHorizontal2,
  Layers3,
  PanelLeft,
  FlipVertical2,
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
import { TimelapseDialog } from "@/components/editor/timelapse-dialog";
import { exportArtworkPng } from "@/lib/canvas/export-artwork";
import type { PerspectiveMode } from "@/types/studio";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

const SAVE_LABEL: Record<string, string> = {
  saved: "Saved",
  saving: "Saving",
  unsaved: "Unsaved",
  error: "Save failed",
};

export function TopToolbar({ compact = false }: { compact?: boolean }) {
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
  const canvasFlipped = useEditorStore((state) => state.canvasFlipped);
  const toggleCanvasFlip = useEditorStore((state) => state.toggleCanvasFlip);
  const symmetry = useEditorStore((state) => state.symmetry);
  const setSymmetry = useEditorStore((state) => state.setSymmetry);
  const documentState = useEditorStore((state) => state.document);
  const setPerspectiveMode = useEditorStore((state) => state.setPerspectiveMode);
  const setPerspective = useEditorStore((state) => state.setPerspective);
  const perspectiveMode = documentState?.perspective?.mode ?? "off";
  const toggleLeft = useEditorStore((state) => state.toggleLeft);
  const toggleRight = useEditorStore((state) => state.toggleRight);
  const hydrate = useEditorStore((state) => state.hydrate);
  const setVariations = useEditorStore((state) => state.setVariations);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#e0d4c6] bg-[#f6f0e7]/95 px-3 backdrop-blur-sm md:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/" className="font-heading text-xl tracking-tight text-[#1c1917]">
          Threadform
        </Link>
        <span className="hidden h-4 w-px bg-[#e0d4c6] sm:block" />
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-sm text-[#1c1917]">{project?.name ?? "Untitled"}</p>
          <p className="text-[10px] tracking-[0.16em] text-[#8a8178] uppercase">{SAVE_LABEL[saveStatus]}</p>
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        <Button variant="ghost" size="icon-sm" onClick={undo} disabled={!canUndo()} aria-label="Undo">
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={redo} disabled={!canRedo()} aria-label="Redo">
          <Redo2 />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(Math.max(0.08, zoom - 0.1))} aria-label="Zoom out">
          <ZoomOut />
        </Button>
        <span className="hidden w-11 text-center text-xs text-[#5c564e] sm:inline">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(Math.min(4, zoom + 0.1))} aria-label="Zoom in">
          <ZoomIn />
        </Button>
        <Button
          variant={canvasFlipped ? "default" : "ghost"}
          size="icon-sm"
          onClick={toggleCanvasFlip}
          aria-label="Flip canvas"
          aria-pressed={canvasFlipped}
        >
          <FlipHorizontal2 />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant={symmetry === "off" ? "ghost" : "default"}
                size="icon-sm"
                aria-label="Symmetry"
                aria-pressed={symmetry !== "off"}
              />
            }
          >
            <FlipVertical2 />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => setSymmetry("off")}>Symmetry off</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSymmetry("vertical")}>Vertical symmetry</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSymmetry("horizontal")}>Horizontal symmetry</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSymmetry("quad")}>Quad symmetry</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant={perspectiveMode === "off" ? "ghost" : "default"}
                size="sm"
                aria-label="Perspective guides"
              />
            }
          >
            {perspectiveMode === "off" ? "Guides" : `${perspectiveMode}-pt`}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {(["off", "1", "2", "3"] as PerspectiveMode[]).map((mode) => (
              <DropdownMenuItem key={mode} onClick={() => setPerspectiveMode(mode)}>
                {mode === "off" ? "Perspective off" : `${mode}-point perspective`}
              </DropdownMenuItem>
            ))}
            {perspectiveMode !== "off" ? (
              <>
                <DropdownMenuItem
                  onClick={() =>
                    setPerspective({ visible: !(documentState?.perspective?.visible ?? true) })
                  }
                >
                  {documentState?.perspective?.visible === false ? "Show guides" : "Hide guides"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPerspectiveMode(perspectiveMode)}>Reset guides</DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
        <TimelapseDialog />
        {!compact ? (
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
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          className={compact ? "px-2 text-xs" : undefined}
          onClick={() => project && router.push(`/studio/${project.id}/moodboard`)}
        >
          {compact ? "Board" : "Moodboard"}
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
          <span className="hidden sm:inline">Export</span>
        </Button>
        {!compact ? (
          <Button variant="ghost" size="icon-sm" onClick={toggleLeft} aria-label="Toggle tools">
            <PanelLeft />
          </Button>
        ) : null}
        <Button variant="ghost" size="icon-sm" onClick={toggleRight} aria-label="Toggle panels">
          <Layers3 />
        </Button>
      </div>
    </header>
  );
}
