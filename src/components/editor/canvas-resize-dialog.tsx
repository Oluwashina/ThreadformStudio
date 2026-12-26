"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskBounds } from "@/lib/canvas/selection";
import { useEditorStore } from "@/stores/editor-store";

export function CanvasResizeDialog() {
  const documentState = useEditorStore((state) => state.document);
  const resizeCanvas = useEditorStore((state) => state.resizeCanvas);
  const cropCanvas = useEditorStore((state) => state.cropCanvas);
  const selectionMask = useEditorStore((state) => state.selectionMask);
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(documentState?.width ?? 1200);
  const [height, setHeight] = useState(documentState?.height ?? 1600);
  const [dpi, setDpi] = useState(documentState?.dpi ?? 72);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && documentState) {
          setWidth(documentState.width);
          setHeight(documentState.height);
          setDpi(documentState.dpi);
        }
      }}
    >
      <DialogTrigger render={<Button variant="ghost" size="sm" />}>Canvas</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Canvas size</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Width</Label>
            <Input type="number" value={width} onChange={(event) => setWidth(Number(event.target.value))} />
          </div>
          <div>
            <Label>Height</Label>
            <Input type="number" value={height} onChange={(event) => setHeight(Number(event.target.value))} />
          </div>
          <div className="col-span-2">
            <Label>DPI</Label>
            <Input type="number" value={dpi} onChange={(event) => setDpi(Number(event.target.value))} />
          </div>
        </div>
        <Button
          onClick={() => {
            resizeCanvas(width, height, dpi);
            setOpen(false);
          }}
        >
          Resize canvas
        </Button>
        <Button
          variant="outline"
          disabled={!selectionMask || !documentState}
          onClick={() => {
            if (!documentState || !selectionMask) {
              return;
            }
            const bounds = maskBounds(selectionMask, documentState.width, documentState.height);
            if (!bounds) {
              return;
            }
            cropCanvas(bounds.x, bounds.y, bounds.width, bounds.height);
            setOpen(false);
          }}
        >
          Crop to selection
        </Button>
      </DialogContent>
    </Dialog>
  );
}
