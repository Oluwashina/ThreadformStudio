import { captureArtworkCanvas } from "@/lib/canvas/export-artwork";
import { idbGet, idbSet, STORES } from "@/lib/persistence/idb";

const MAX_FRAMES = 600;
const MIN_INTERVAL_MS = 180;

export interface TimelapseFrame {
  capturedAt: number;
  blob: Blob;
}

export interface TimelapseRecord {
  id: string;
  projectId: string;
  variationId: string;
  frames: TimelapseFrame[];
  recording: boolean;
}

function recordId(projectId: string, variationId: string): string {
  return `${projectId}:${variationId}`;
}

export async function loadTimelapse(projectId: string, variationId: string): Promise<TimelapseRecord> {
  const existing = await idbGet<TimelapseRecord>(STORES.timelapse, recordId(projectId, variationId));
  return (
    existing ?? {
      id: recordId(projectId, variationId),
      projectId,
      variationId,
      frames: [],
      recording: true,
    }
  );
}

export async function saveTimelapse(record: TimelapseRecord): Promise<void> {
  await idbSet(STORES.timelapse, record);
}

export async function captureTimelapseFrame(projectId: string, variationId: string): Promise<TimelapseRecord> {
  const record = await loadTimelapse(projectId, variationId);
  if (!record.recording) {
    return record;
  }

  const last = record.frames[record.frames.length - 1];
  if (last && Date.now() - last.capturedAt < MIN_INTERVAL_MS) {
    return record;
  }

  let canvas: HTMLCanvasElement;
  try {
    canvas = captureArtworkCanvas(0.35, { hideGuides: true });
  } catch {
    return record;
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
  if (!blob) {
    return record;
  }

  const frames = [...record.frames, { capturedAt: Date.now(), blob }];
  const next: TimelapseRecord = {
    ...record,
    frames: frames.length > MAX_FRAMES ? frames.filter((_, index) => index % 2 === 0 || index === frames.length - 1) : frames,
  };
  await saveTimelapse(next);
  return next;
}

export async function setTimelapseRecording(
  projectId: string,
  variationId: string,
  recording: boolean,
): Promise<TimelapseRecord> {
  const record = await loadTimelapse(projectId, variationId);
  const next = { ...record, recording };
  await saveTimelapse(next);
  return next;
}

export async function clearTimelapse(projectId: string, variationId: string): Promise<TimelapseRecord> {
  const record = await loadTimelapse(projectId, variationId);
  const next = { ...record, frames: [] };
  await saveTimelapse(next);
  return next;
}

function loadFrame(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(blob);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to read a time-lapse frame."));
    };
    image.src = url;
  });
}

export async function exportTimelapseVideo(
  frames: TimelapseFrame[],
  filename: string,
  fps = 12,
): Promise<void> {
  if (frames.length === 0) {
    throw new Error("Record a few strokes before exporting a time-lapse.");
  }

  const first = await loadFrame(frames[0].blob);
  const canvas = document.createElement("canvas");
  canvas.width = first.naturalWidth;
  canvas.height = first.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create a time-lapse canvas.");
  }

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "video/mp4";
  const extension = mimeType.includes("mp4") ? "mp4" : "webm";
  const downloadName = filename.replace(/\.(webm|mp4)$/i, `.${extension}`);
  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = () => reject(new Error("Time-lapse export failed."));
  });

  recorder.start();
  for (const frame of frames) {
    const image = await loadFrame(frame.blob);
    context.fillStyle = "#f4efe6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    await new Promise((resolve) => window.setTimeout(resolve, 1000 / fps));
  }
  recorder.stop();
  const blob = await finished;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = downloadName;
  link.click();
  URL.revokeObjectURL(url);
}

export { loadFrame };
