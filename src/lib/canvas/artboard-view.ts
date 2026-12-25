export function artboardView(
  pan: { x: number; y: number },
  zoom: number,
  flipped: boolean,
  width: number,
): { x: number; y: number; scaleX: number; scaleY: number } {
  return {
    x: flipped ? pan.x + width * zoom : pan.x,
    y: pan.y,
    scaleX: flipped ? -zoom : zoom,
    scaleY: zoom,
  };
}
