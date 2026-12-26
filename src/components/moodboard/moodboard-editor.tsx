"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TourGuide } from "@/components/tour/tour-guide";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestTour } from "@/lib/tour";
import { MOODBOARD_TOUR_STEPS } from "@/lib/tour-steps";
import { exportDomNodeToPng } from "@/lib/export/png";
import { isAllowedImage, readImageFile } from "@/lib/files";
import { createId, nowIso } from "@/lib/ids";
import { getPersistence } from "@/lib/persistence";
import type { AssetRecord, Moodboard, MoodboardElement, Project } from "@/types/studio";

export function MoodboardEditor({ projectId }: { projectId: string }) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [board, setBoard] = useState<Moodboard | null>(null);
  const [assets, setAssets] = useState<Record<string, AssetRecord>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number; mode: "move" | "resize" } | null>(
    null,
  );

  useEffect(() => {
    const persistence = getPersistence();
    void Promise.all([
      persistence.getProject(projectId),
      persistence.loadMoodboard(projectId),
      persistence.listAssets(projectId),
    ]).then(([nextProject, nextBoard, nextAssets]) => {
      setProject(nextProject);
      setBoard(nextBoard);
      setAssets(Object.fromEntries(nextAssets.map((asset) => [asset.id, asset])));
    });
  }, [projectId]);

  const persist = async (next: Moodboard) => {
    setBoard(next);
    await getPersistence().saveMoodboard(next);
  };

  const addElement = async (element: MoodboardElement) => {
    if (!board) {
      return;
    }
    await persist({ ...board, elements: [...board.elements, element], updatedAt: nowIso() });
    setSelectedId(element.id);
  };

  if (!project || !board) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f3ece2] text-sm tracking-[0.18em] uppercase">
        Opening moodboard
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-[#f3ece2] text-[#1c1917]">
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-[#e0d4c6] px-4">
        <div className="min-w-0">
          <Link href="/" className="font-heading text-xl">
            Threadform
          </Link>
          <p className="truncate text-sm text-[#6f675e]">{project.name} moodboard</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => requestTour("moodboard")}>
            Tour
          </Button>
          <Link href={`/studio/${project.id}`} className="text-xs tracking-[0.14em] uppercase">
            Editor
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (boardRef.current) {
                void exportDomNodeToPng(boardRef.current, `${project.name}-moodboard.png`, 1600, 1000);
              }
            }}
          >
            Export board
          </Button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside data-tour="moodboard-tools" className="flex shrink-0 flex-wrap gap-2 border-b border-[#e0d4c6] p-3 md:w-56 md:flex-col md:flex-nowrap md:space-y-3 md:border-r md:border-b-0 md:p-4">
          <label className="block w-full md:min-w-0">
            <span className="text-[11px] tracking-[0.16em] text-[#8a8178] uppercase">Inspiration</span>
            <Input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="mt-2"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file || !isAllowedImage(file)) {
                  return;
                }
                const image = await readImageFile(file);
                const asset = await getPersistence().saveAsset(
                  {
                    id: createId(),
                    projectId,
                    name: file.name,
                    mimeType: file.type,
                    width: image.width,
                    height: image.height,
                    src: image.src,
                    createdAt: nowIso(),
                  },
                  file,
                );
                setAssets((current) => ({ ...current, [asset.id]: asset }));
                await addElement({
                  id: createId(),
                  type: "image",
                  x: 80,
                  y: 80,
                  width: 240,
                  height: 300,
                  rotation: 0,
                  zIndex: board.elements.length + 1,
                  assetId: asset.id,
                });
              }}
            />
          </label>
          <Button
            variant="outline"
            className="shrink-0 md:w-full"
            onClick={() =>
              void addElement({
                id: createId(),
                type: "note",
                x: 140,
                y: 120,
                width: 220,
                height: 140,
                rotation: 0,
                zIndex: board.elements.length + 1,
                text: "Silhouette note",
              })
            }
          >
            Add note
          </Button>
          <Button
            variant="outline"
            className="shrink-0 md:w-full"
            onClick={() =>
              void addElement({
                id: createId(),
                type: "swatch",
                x: 180,
                y: 180,
                width: 88,
                height: 88,
                rotation: 0,
                zIndex: board.elements.length + 1,
                color: "#8c4a3a",
              })
            }
          >
            Add swatch
          </Button>
          <Button
            variant="outline"
            className="shrink-0 md:w-full"
            onClick={() =>
              void addElement({
                id: createId(),
                type: "material",
                x: 220,
                y: 220,
                width: 200,
                height: 120,
                rotation: 0,
                zIndex: board.elements.length + 1,
                material: "Wool crepe",
                text: "Dry hand, compact weave",
              })
            }
          >
            Add material
          </Button>
        </aside>
        <div
          ref={boardRef}
          data-tour="moodboard-board"
          className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
          style={{ background: board.background, touchAction: "none" }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag || !boardRef.current) {
              return;
            }
            const rect = boardRef.current.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            setBoard({
              ...board,
              elements: board.elements.map((element) => {
                if (element.id !== drag.id) {
                  return element;
                }
                if (drag.mode === "resize") {
                  return {
                    ...element,
                    width: Math.max(64, x - element.x),
                    height: Math.max(64, y - element.y),
                  };
                }
                return { ...element, x: x - drag.offsetX, y: y - drag.offsetY };
              }),
            });
          }}
          onPointerUp={() => {
            if (dragRef.current && board) {
              void persist(board);
            }
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            if (dragRef.current && board) {
              void persist(board);
            }
            dragRef.current = null;
          }}
        >
          {board.elements.map((element) => {
            const asset = element.assetId ? assets[element.assetId] : undefined;
            return (
              <div
                key={element.id}
                className={`absolute border ${selectedId === element.id ? "border-[#1c1917]" : "border-[#e4d9cc]"} bg-[#fbf7f1]`}
                style={{
                  left: element.x,
                  top: element.y,
                  width: element.width,
                  height: element.height,
                  zIndex: element.zIndex,
                }}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  const rect = event.currentTarget.getBoundingClientRect();
                  dragRef.current = {
                    id: element.id,
                    offsetX: event.clientX - rect.left,
                    offsetY: event.clientY - rect.top,
                    mode: "move",
                  };
                  setSelectedId(element.id);
                }}
              >
                {element.type === "image" && asset ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    data-export-image
                    src={asset.src}
                    alt={asset.name}
                    className="h-full w-full object-cover"
                  />
                ) : null}
                {element.type === "note" ? (
                  <textarea
                    data-export-note
                    className="h-full w-full resize-none bg-transparent p-3 text-sm outline-none"
                    value={element.text ?? ""}
                    onChange={(event) =>
                      setBoard({
                        ...board,
                        elements: board.elements.map((item) =>
                          item.id === element.id ? { ...item, text: event.target.value } : item,
                        ),
                      })
                    }
                    onBlur={() => board && void persist(board)}
                  />
                ) : null}
                {element.type === "swatch" ? (
                  <div data-export-swatch data-color={element.color} className="h-full w-full" style={{ background: element.color }} />
                ) : null}
                {element.type === "material" ? (
                  <div className="flex h-full flex-col justify-end p-3">
                    <p className="font-heading text-xl">{element.material}</p>
                    <p data-export-note className="text-xs text-[#6f675e]">
                      {element.text}
                    </p>
                  </div>
                ) : null}
                <button
                  type="button"
                  aria-label="Resize"
                  className="absolute right-0 bottom-0 size-6 bg-[#1c1917]"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    dragRef.current = { id: element.id, offsetX: 0, offsetY: 0, mode: "resize" };
                    setSelectedId(element.id);
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>
      <TourGuide tourId="moodboard" steps={MOODBOARD_TOUR_STEPS} />
    </div>
  );
}
