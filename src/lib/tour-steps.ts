import { requestStudioTab, type TourStep } from "@/lib/tour";
import { useEditorStore } from "@/stores/editor-store";

function openStudioPanels(tab?: string) {
  const store = useEditorStore.getState();
  store.setLeftOpen(true);
  store.setRightOpen(true);
  if (tab) {
    requestStudioTab(tab);
  }
}

export const DASHBOARD_TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to Threadform",
    body: "This short tour shows where projects live and how to start a look. Skip it anytime, or replay it later from Take a tour.",
  },
  {
    id: "create",
    title: "Create a project",
    body: "Start a canvas for a look, collection study, or croquis sketch. Name it, pick a size, and the studio opens.",
    target: "dashboard-create",
  },
  {
    id: "projects",
    title: "Return to saved work",
    body: "Recent projects stay here. Open the editor to keep drawing, or open the moodboard to gather references.",
    target: "dashboard-projects",
  },
];

export const STUDIO_TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Your fashion studio",
    body: "Draw, layer, and develop a look on this canvas. Use Next to walk through the workspace, or Skip to start drawing.",
  },
  {
    id: "tools",
    title: "Drawing tools",
    body: "Brush, eraser, fill, selection, text, and more sit in this bar. Pick a tool, then draw on the canvas.",
    target: "studio-tools",
    prepare: () => openStudioPanels(),
  },
  {
    id: "canvas",
    title: "The canvas",
    body: "Draw with a mouse, stylus, or finger. Hold Space to pan. Pinch, or use the zoom buttons, to change scale.",
    target: "studio-canvas",
  },
  {
    id: "layers",
    title: "Layers",
    body: "Stack linework, color, and notes. Hide, lock, or adjust a layer without changing the rest of the look.",
    target: "studio-panels",
    prepare: () => openStudioPanels("layers"),
  },
  {
    id: "brushes",
    title: "Brushes and erasers",
    body: "Open Brush for Marker, Soft Brush, Soft Hair, Flow Hair, Flow Airbrush, liners, and the eraser set.",
    target: "studio-panels",
    prepare: () => openStudioPanels("brushes"),
  },
  {
    id: "studio-tabs",
    title: "Color, refs, and figure",
    body: "Color holds palettes. Refs keeps images close. Figure places a croquis so you can sketch the look on a body.",
    target: "studio-tabs",
    prepare: () => openStudioPanels("color"),
  },
  {
    id: "toolbar",
    title: "Studio bar",
    body: "Undo, zoom, symmetry, guides, variations, moodboard, and export live along the top.",
    target: "studio-toolbar",
  },
  {
    id: "ready",
    title: "Ready to draw",
    body: "B brush, E eraser, G fill, T text. Two-finger tap undoes. Replay this tour anytime from Tour in the top bar.",
  },
];

export const MOODBOARD_TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Moodboard",
    body: "Collect images, notes, and swatches for the look. Skip this tour whenever you like.",
  },
  {
    id: "tools",
    title: "Add inspiration",
    body: "Upload images, add notes and color swatches, then arrange them on the board.",
    target: "moodboard-tools",
  },
  {
    id: "board",
    title: "Arrange the board",
    body: "Drag pieces to compose the story of the look, then export the board or return to the editor.",
    target: "moodboard-board",
  },
];
