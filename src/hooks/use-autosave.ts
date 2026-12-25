"use client";

import { useEffect, useRef } from "react";
import { captureArtworkThumbnail } from "@/lib/canvas/export-artwork";
import { getPersistence } from "@/lib/persistence";
import { useEditorStore } from "@/stores/editor-store";

export function useAutosave(enabled: boolean): void {
  const document = useEditorStore((state) => state.document);
  const project = useEditorStore((state) => state.project);
  const palettes = useEditorStore((state) => state.palettes);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const setSaveStatus = useEditorStore((state) => state.setSaveStatus);
  const setProject = useEditorStore((state) => state.setProject);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !document || !project || saveStatus !== "unsaved") {
      return;
    }

    if (timer.current) {
      window.clearTimeout(timer.current);
    }

    timer.current = window.setTimeout(async () => {
      const persistence = getPersistence();
      setSaveStatus("saving");
      try {
        await persistence.saveDocument(document);
        for (const palette of palettes) {
          await persistence.savePalette(palette);
        }

        const thumbnail = captureArtworkThumbnail() ?? project.thumbnail;

        const nextProject = {
          ...project,
          thumbnail,
          updatedAt: new Date().toISOString(),
        };
        await persistence.updateProject(nextProject);
        setProject(nextProject);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, 800);

    return () => {
      if (timer.current) {
        window.clearTimeout(timer.current);
      }
    };
  }, [document, enabled, palettes, project, saveStatus, setProject, setSaveStatus]);
}
