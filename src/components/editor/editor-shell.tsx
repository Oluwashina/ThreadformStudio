"use client";

import { useEffect, useState } from "react";
import { BrushPuck } from "@/components/editor/brush-puck";
import { LayerAdjustFilters } from "@/components/editor/layer-adjust-filters";
import { CanvasStage } from "@/components/editor/canvas-stage";
import { LeftToolbar } from "@/components/editor/left-toolbar";
import { ReferenceOverlay } from "@/components/editor/reference-overlay";
import { RightSidebar } from "@/components/editor/right-sidebar";
import { StudioHints } from "@/components/editor/studio-hints";
import { TopToolbar } from "@/components/editor/top-toolbar";
import { TourGuide } from "@/components/tour/tour-guide";
import { STUDIO_TOUR_STEPS } from "@/lib/tour-steps";
import { useAutosave } from "@/hooks/use-autosave";
import { useEditorShortcuts } from "@/hooks/use-editor-shortcuts";
import { useMediaQuery } from "@/hooks/use-media-query";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

export function EditorShell({ projectId }: { projectId: string }) {
  const hydrate = useEditorStore((state) => state.hydrate);
  const reset = useEditorStore((state) => state.reset);
  const ready = useEditorStore((state) => state.ready);
  const notice = useEditorStore((state) => state.notice);
  const setNotice = useEditorStore((state) => state.setNotice);
  const setLeftOpen = useEditorStore((state) => state.setLeftOpen);
  const setRightOpen = useEditorStore((state) => state.setRightOpen);
  const isCompact = useMediaQuery("(max-width: 960px)");
  const [error, setError] = useState<string | null>(null);

  useEditorShortcuts();
  useAutosave(ready);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [notice, setNotice]);

  useEffect(() => {
    if (isCompact) {
      setLeftOpen(true);
      setRightOpen(false);
    } else {
      setLeftOpen(true);
      setRightOpen(true);
    }
  }, [isCompact, setLeftOpen, setRightOpen]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const snapshot = await getPersistence().loadStudio(projectId);
        if (!snapshot) {
          setError("This project could not be opened.");
          return;
        }
        if (!cancelled) {
          hydrate(snapshot);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to open project.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      reset();
    };
  }, [hydrate, projectId, reset]);

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f3ece2] px-6 text-[#1c1917]">
        {error}
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f3ece2] text-sm tracking-[0.18em] text-[#6f675e] uppercase">
        Opening studio
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f3ece2] text-[#1c1917]">
      <TopToolbar compact={isCompact} />
      <div className="flex min-h-0 flex-1">
        {!isCompact ? <LeftToolbar /> : null}
        <main className="relative min-w-0 flex-1">
          <CanvasStage />
          <LayerAdjustFilters />
          <BrushPuck />
          <ReferenceOverlay />
          <StudioHints />
          <TourGuide tourId="studio" steps={STUDIO_TOUR_STEPS} />
          {notice ? (
            <p className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-sm bg-[#1c1917] px-3 py-1.5 text-xs text-[#f6f0e7]">
              {notice}
            </p>
          ) : null}
          <p className="pointer-events-none absolute bottom-3 left-3 hidden rounded-sm bg-[#f6f0e7]/90 px-2 py-1 text-[10px] tracking-[0.14em] text-[#6f675e] uppercase md:block">
            Draw with mouse or stylus · Space to pan · T for text · F to flip · M for symmetry · Select to move guides
          </p>
          {isCompact ? (
            <p className="pointer-events-none absolute bottom-3 left-3 rounded-sm bg-[#f6f0e7]/90 px-2 py-1 text-[10px] tracking-[0.14em] text-[#6f675e] uppercase">
              Draw with a finger · Pinch to zoom · Two-finger tap to undo
            </p>
          ) : null}
        </main>
        <RightSidebar mobile={isCompact} />
      </div>
      {isCompact ? <LeftToolbar orientation="horizontal" /> : null}
    </div>
  );
}
