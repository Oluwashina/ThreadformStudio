export type TourId = "dashboard" | "studio" | "moodboard";

export type TourStep = {
  id: string;
  title: string;
  body: string;
  target?: string;
  prepare?: () => void;
};

const TOUR_EVENT = "threadform-tour";
const STUDIO_TAB_EVENT = "threadform-studio-tab";

export function tourStorageKey(id: TourId): string {
  return `threadform-tour-v1-${id}`;
}

export function hasCompletedTour(id: TourId): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  return window.localStorage.getItem(tourStorageKey(id)) === "1";
}

export function markTourComplete(id: TourId): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(tourStorageKey(id), "1");
}

export function requestTour(id: TourId): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent<TourId>(TOUR_EVENT, { detail: id }));
}

export function subscribeTourRequests(handler: (id: TourId) => void): () => void {
  const onRequest = (event: Event) => {
    handler((event as CustomEvent<TourId>).detail);
  };
  window.addEventListener(TOUR_EVENT, onRequest);
  return () => window.removeEventListener(TOUR_EVENT, onRequest);
}

export function requestStudioTab(tab: string): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent<string>(STUDIO_TAB_EVENT, { detail: tab }));
}

export function subscribeStudioTab(handler: (tab: string) => void): () => void {
  const onTab = (event: Event) => {
    handler((event as CustomEvent<string>).detail);
  };
  window.addEventListener(STUDIO_TAB_EVENT, onTab);
  return () => window.removeEventListener(STUDIO_TAB_EVENT, onTab);
}
