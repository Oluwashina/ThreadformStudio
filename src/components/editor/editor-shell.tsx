"use client";

import { useEffect, useState } from "react";
import { CanvasStage } from "@/components/editor/canvas-stage";
import { LeftToolbar } from "@/components/editor/left-toolbar";
import { RightSidebar } from "@/components/editor/right-sidebar";
import { TopToolbar } from "@/components/editor/top-toolbar";
import { useAutosave } from "@/hooks/use-autosave";
import { useEditorShortcuts } from "@/hooks/use-editor-shortcuts";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

export function EditorShell({ projectId }: { projectId: string }) {
  const hydrate = useEditorStore((state) => state.hydrate);
  const reset = useEditorStore((state) => state.reset);
  const ready = useEditorStore((state) => state.ready);
  const [error, setError] = useState<string | null>(null);

  useEditorShortcuts();
  useAutosave(ready);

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
      <div className="flex min-h-screen items-center justify-center bg-[#f4efe6] text-[#1c1917]">
        {error}
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4efe6] text-sm tracking-[0.18em] text-[#6f675e] uppercase">
        Opening studio
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#f4efe6] text-[#1c1917]">
      <TopToolbar />
      <div className="flex min-h-0 flex-1">
        <LeftToolbar />
        <main className="min-w-0 flex-1">
          <CanvasStage />
        </main>
        <RightSidebar />
      </div>
    </div>
  );
}
