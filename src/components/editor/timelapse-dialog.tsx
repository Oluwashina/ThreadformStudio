"use client";

import { useEffect, useRef, useState } from "react";
import { Clapperboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  captureTimelapseFrame,
  clearTimelapse,
  exportTimelapseVideo,
  loadFrame,
  loadTimelapse,
  setTimelapseRecording,
  type TimelapseRecord,
} from "@/lib/canvas/timelapse";
import { useEditorStore } from "@/stores/editor-store";

export function TimelapseDialog({
  showTrigger = true,
  open: openProp,
  onOpenChange,
}: {
  showTrigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const project = useEditorStore((state) => state.project);
  const documentState = useEditorStore((state) => state.document);
  const historyIndex = useEditorStore((state) => state.historyIndex);
  const ready = useEditorStore((state) => state.ready);
  const setNotice = useEditorStore((state) => state.setNotice);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = onOpenChange ?? setUncontrolledOpen;
  const [record, setRecord] = useState<TimelapseRecord | null>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState(12);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasFrames = Boolean(record?.frames.length);

  useEffect(() => {
    if (!ready || !project || !documentState) {
      return;
    }
    const timer = window.setTimeout(() => {
      void captureTimelapseFrame(project.id, documentState.variationId).then(setRecord);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [documentState, historyIndex, project, ready]);

  useEffect(() => {
    if (!open || !project || !documentState) {
      return;
    }
    void loadTimelapse(project.id, documentState.variationId).then((next) => {
      setRecord(next);
      setFrameIndex(Math.max(0, next.frames.length - 1));
    });
  }, [documentState, open, project]);

  useEffect(() => {
    const frame = record?.frames[frameIndex];
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!frame || !canvas || !context) {
      return;
    }
    let cancelled = false;
    void loadFrame(frame.blob).then((image) => {
      if (cancelled) {
        return;
      }
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      context.drawImage(image, 0, 0);
    });
    return () => {
      cancelled = true;
    };
  }, [frameIndex, record]);

  useEffect(() => {
    if (!playing || !record || record.frames.length === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setFrameIndex((current) => {
        if (current >= record.frames.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 1000 / fps);
    return () => window.clearInterval(timer);
  }, [fps, playing, record]);

  if (!project || !documentState) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger ? (
        <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Time-lapse" />}>
          <Clapperboard />
        </DialogTrigger>
      ) : null}
      <DialogContent className="max-w-lg bg-[#f6f0e7]">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">Time-lapse</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="overflow-hidden border border-[#e4d9cc] bg-[#f4efe6]">
            {hasFrames ? (
              <canvas ref={canvasRef} className="mx-auto max-h-80 w-auto" aria-label="Time-lapse frame" />
            ) : (
              <p className="px-4 py-16 text-center text-sm text-[#8a8178]">Draw to start recording the process.</p>
            )}
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, (record?.frames.length ?? 1) - 1)}
            value={frameIndex}
            onChange={(event) => {
              setPlaying(false);
              setFrameIndex(Number(event.target.value));
            }}
            className="w-full accent-[#1c1917]"
            aria-label="Time-lapse frame"
          />
          <p className="text-xs text-[#6f675e]">
            Frame {record?.frames.length ? frameIndex + 1 : 0} of {record?.frames.length ?? 0}
            {record?.recording ? " · Recording" : " · Paused"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFrameIndex(0);
                setPlaying(true);
              }}
              disabled={!record?.frames.length}
            >
              Play
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPlaying(false)}>
              Pause
            </Button>
            {[6, 12, 24].map((speed) => (
              <Button
                key={speed}
                variant={fps === speed ? "default" : "outline"}
                size="sm"
                onClick={() => setFps(speed)}
              >
                {speed} fps
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void setTimelapseRecording(project.id, documentState.variationId, !(record?.recording ?? true)).then(
                  setRecord,
                );
              }}
            >
              {record?.recording ? "Pause recording" : "Resume recording"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void exportTimelapseVideo(
                  record?.frames ?? [],
                  `${project.name.replace(/\s+/g, "-").toLowerCase()}-timelapse.webm`,
                  fps,
                ).catch((error: unknown) => {
                  setNotice(error instanceof Error ? error.message : "Unable to export time-lapse.");
                });
              }}
              disabled={!record?.frames.length}
            >
              Export video
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void clearTimelapse(project.id, documentState.variationId).then((next) => {
                  setRecord(next);
                  setFrameIndex(0);
                  setPlaying(false);
                });
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
