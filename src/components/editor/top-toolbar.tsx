"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  Maximize2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CanvasResizeDialog } from "@/components/editor/canvas-resize-dialog";
import { ScanSketchButton } from "@/components/editor/scan-sketch-dialog";
import { TimelapseDialog } from "@/components/editor/timelapse-dialog";
import { VariationCompare } from "@/components/editor/variation-compare";
import { exportArtworkJpg, exportArtworkPdf, exportArtworkPng } from "@/lib/canvas/export-artwork";
import type { PerspectiveMode } from "@/types/studio";
import { getPersistence } from "@/lib/persistence";
import { requestTour } from "@/lib/tour";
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
  const requestFit = useEditorStore((state) => state.requestFit);
  const setGuideKind = useEditorStore((state) => state.setGuideKind);
  const canvasFlipped = useEditorStore((state) => state.canvasFlipped);
  const toggleCanvasFlip = useEditorStore((state) => state.toggleCanvasFlip);
  const symmetry = useEditorStore((state) => state.symmetry);
  const setSymmetry = useEditorStore((state) => state.setSymmetry);
  const documentState = useEditorStore((state) => state.document);
  const guides = documentState?.guides;
  const setPerspectiveMode = useEditorStore((state) => state.setPerspectiveMode);
  const setPerspective = useEditorStore((state) => state.setPerspective);
  const perspectiveMode = documentState?.perspective?.mode ?? "off";
  const toggleLeft = useEditorStore((state) => state.toggleLeft);
  const toggleRight = useEditorStore((state) => state.toggleRight);
  const hydrate = useEditorStore((state) => state.hydrate);
  const setVariations = useEditorStore((state) => state.setVariations);
  const setCompareVariationId = useEditorStore((state) => state.setCompareVariationId);
  const setHintsOpen = useEditorStore((state) => state.setHintsOpen);
  const [timelapseOpen, setTimelapseOpen] = useState(false);

  return (
    <header data-tour="studio-toolbar" className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#e0d4c6] bg-[#f6f0e7]/95 px-3 backdrop-blur-sm md:px-4">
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
        <Button variant="ghost" size="icon-sm" onClick={requestFit} aria-label="Fit canvas">
          <Maximize2 />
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
                variant={symmetry.mode === "off" ? "ghost" : "default"}
                size="icon-sm"
                aria-label="Symmetry"
                aria-pressed={symmetry.mode !== "off"}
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
            <DropdownMenuItem onClick={() => setSymmetry("free")}>Free-angle symmetry</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSymmetry("radial")}>Radial symmetry</DropdownMenuItem>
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
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant={guides?.kind && guides.kind !== "off" ? "default" : "ghost"} size="sm" aria-label="Drawing guides" />
            }
          >
            Rulers
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => setGuideKind("off")}>Guides off</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setGuideKind("ruler")}>Ruler</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setGuideKind("ellipse")}>Ellipse guide</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setGuideKind("curve")}>Curve guide</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CanvasResizeDialog />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>More</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => document.getElementById("scan-sketch-input")?.click()}>
              Scan sketch
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTimelapseOpen(true)}>Time-lapse</DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                const other = variations.find((variation) => variation.id !== project?.activeVariationId);
                if (other) {
                  setCompareVariationId(other.id);
                }
              }}
            >
              Compare
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = ".psd,image/vnd.adobe.photoshop";
                input.onchange = async () => {
                  const file = input.files?.[0];
                  if (!file) {
                    return;
                  }
                  const { importPsdFile } = await import("@/lib/canvas/psd-import");
                  await importPsdFile(file);
                };
                input.click();
              }}
            >
              Import PSD
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => requestTour("studio")}>Studio tour</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setHintsOpen(true)}>Shortcuts</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ScanSketchButton showTrigger={false} />
        <TimelapseDialog showTrigger={false} open={timelapseOpen} onOpenChange={setTimelapseOpen} />
        <VariationCompare showTrigger={false} />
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
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            <Download />
            <span className="hidden sm:inline">Export</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem
              onClick={() => project && exportArtworkPng(`${project.name.replace(/\s+/g, "-").toLowerCase()}.png`)}
            >
              PNG
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => project && exportArtworkJpg(`${project.name.replace(/\s+/g, "-").toLowerCase()}.jpg`)}
            >
              JPG
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => project && exportArtworkPdf(`${project.name.replace(/\s+/g, "-").toLowerCase()}.pdf`)}
            >
              PDF
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {!compact ? (
          <Button variant="ghost" size="icon-sm" onClick={toggleLeft} aria-label="Toggle tools">
            <PanelLeft />
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={() => requestTour("studio")}>
          Tour
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={toggleRight} aria-label="Toggle panels">
          <Layers3 />
        </Button>
      </div>
    </header>
  );
}
