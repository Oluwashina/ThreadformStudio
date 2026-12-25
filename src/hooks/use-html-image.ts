"use client";

import { useEffect, useState } from "react";

export function useHtmlImage(src: string | undefined): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<{ src: string; image: HTMLImageElement } | null>(null);

  useEffect(() => {
    if (!src) {
      return;
    }

    const element = new window.Image();
    element.crossOrigin = "anonymous";
    element.onload = () => setLoaded({ src, image: element });
    element.onerror = () => setLoaded(null);
    element.src = src;

    return () => {
      element.onload = null;
      element.onerror = null;
    };
  }, [src]);

  if (!src || loaded?.src !== src) {
    return null;
  }

  return loaded.image;
}
