"use client";

import { useEffect, useRef } from "react";
import { hexToHsl, hslToHex } from "@/lib/color";
import { useEditorStore } from "@/stores/editor-store";

const WHEEL_SIZE = 196;

function drawWheel(canvas: HTMLCanvasElement, hue: number, saturation: number, lightness: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const size = canvas.width;
  const center = size / 2;
  const outer = center - 2;
  const inner = outer - 18;
  ctx.clearRect(0, 0, size, size);

  for (let angle = 0; angle < 360; angle += 1) {
    const start = ((angle - 90) * Math.PI) / 180;
    const end = ((angle - 89) * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(center, center, outer, start, end);
    ctx.arc(center, center, inner, end, start, true);
    ctx.closePath();
    ctx.fillStyle = `hsl(${angle} 100% 50%)`;
    ctx.fill();
  }

  const square = inner * 1.15;
  const left = center - square / 2;
  const top = center - square / 2;
  const image = ctx.createImageData(Math.round(square), Math.round(square));
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const s = (x / Math.max(1, image.width - 1)) * 100;
      const l = 100 - (y / Math.max(1, image.height - 1)) * 100;
      const hex = hslToHex(hue, s, l);
      const offset = (y * image.width + x) * 4;
      image.data[offset] = Number.parseInt(hex.slice(1, 3), 16);
      image.data[offset + 1] = Number.parseInt(hex.slice(3, 5), 16);
      image.data[offset + 2] = Number.parseInt(hex.slice(5, 7), 16);
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, Math.round(left), Math.round(top));

  const hueAngle = ((hue - 90) * Math.PI) / 180;
  const hueRadius = (outer + inner) / 2;
  ctx.beginPath();
  ctx.arc(center + Math.cos(hueAngle) * hueRadius, center + Math.sin(hueAngle) * hueRadius, 6, 0, Math.PI * 2);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  const markerX = left + (saturation / 100) * square;
  const markerY = top + ((100 - lightness) / 100) * square;
  ctx.beginPath();
  ctx.arc(markerX, markerY, 6, 0, Math.PI * 2);
  ctx.strokeStyle = lightness > 55 ? "#1c1917" : "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function ColorPicker() {
  const color = useEditorStore((state) => state.color);
  const setColor = useEditorStore((state) => state.setColor);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef<"hue" | "sl" | null>(null);
  const hsl = hexToHsl(color);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    canvas.width = WHEEL_SIZE;
    canvas.height = WHEEL_SIZE;
    drawWheel(canvas, hsl.h, hsl.s, hsl.l);
  }, [hsl.h, hsl.l, hsl.s]);

  const applyPointer = (clientX: number, clientY: number, mode: "hue" | "sl") => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const center = canvas.width / 2;
    if (mode === "hue") {
      const angle = (Math.atan2(y - center, x - center) * 180) / Math.PI + 90;
      setColor(hslToHex(angle, hsl.s, hsl.l === 0 || hsl.l === 100 ? 50 : hsl.l));
      return;
    }
    const outer = center - 2;
    const inner = outer - 18;
    const square = inner * 1.15;
    const left = center - square / 2;
    const top = center - square / 2;
    const saturation = Math.min(100, Math.max(0, ((x - left) / square) * 100));
    const lightness = Math.min(100, Math.max(0, 100 - ((y - top) / square) * 100));
    setColor(hslToHex(hsl.h, saturation, lightness));
  };

  const hitMode = (clientX: number, clientY: number): "hue" | "sl" => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return "sl";
    }
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const center = canvas.width / 2;
    const distance = Math.hypot(x - center, y - center);
    const outer = center - 2;
    const inner = outer - 18;
    return distance >= inner && distance <= outer + 2 ? "hue" : "sl";
  };

  return (
    <div className="space-y-3">
      <canvas
        ref={canvasRef}
        width={WHEEL_SIZE}
        height={WHEEL_SIZE}
        className="mx-auto block touch-none"
        aria-label="HSL color wheel"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const mode = hitMode(event.clientX, event.clientY);
          draggingRef.current = mode;
          applyPointer(event.clientX, event.clientY, mode);
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current) {
            return;
          }
          applyPointer(event.clientX, event.clientY, draggingRef.current);
        }}
        onPointerUp={() => {
          draggingRef.current = null;
        }}
      />
      <label className="block space-y-1 text-[11px] tracking-[0.14em] text-[#6f675e] uppercase">
        Hue · {Math.round(hsl.h)}
        <input
          type="range"
          min={0}
          max={360}
          value={hsl.h}
          onChange={(event) => setColor(hslToHex(Number(event.target.value), hsl.s, hsl.l))}
          className="w-full accent-[#1c1917]"
        />
      </label>
      <label className="block space-y-1 text-[11px] tracking-[0.14em] text-[#6f675e] uppercase">
        Saturation · {Math.round(hsl.s)}
        <input
          type="range"
          min={0}
          max={100}
          value={hsl.s}
          onChange={(event) => setColor(hslToHex(hsl.h, Number(event.target.value), hsl.l))}
          className="w-full accent-[#1c1917]"
        />
      </label>
      <label className="block space-y-1 text-[11px] tracking-[0.14em] text-[#6f675e] uppercase">
        Lightness · {Math.round(hsl.l)}
        <input
          type="range"
          min={0}
          max={100}
          value={hsl.l}
          onChange={(event) => setColor(hslToHex(hsl.h, hsl.s, Number(event.target.value)))}
          className="w-full accent-[#1c1917]"
        />
      </label>
    </div>
  );
}
