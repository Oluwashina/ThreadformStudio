"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  hasCompletedTour,
  markTourComplete,
  requestStudioTab,
  subscribeTourRequests,
  type TourId,
  type TourStep,
} from "@/lib/tour";
import { useEditorStore } from "@/stores/editor-store";

type SpotlightRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const CARD_WIDTH = 320;
const CARD_GAP = 14;
const VIEW_PAD = 12;
const SPOT_PAD = 8;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function readTargetRect(target?: string): SpotlightRect | null {
  if (!target) {
    return null;
  }
  const element = document.querySelector(`[data-tour="${target}"]`);
  if (!(element instanceof HTMLElement)) {
    return null;
  }
  const rect = element.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) {
    return null;
  }
  return {
    top: rect.top - SPOT_PAD,
    left: rect.left - SPOT_PAD,
    width: rect.width + SPOT_PAD * 2,
    height: rect.height + SPOT_PAD * 2,
  };
}

function placeCard(spot: SpotlightRect | null, cardHeight: number) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(CARD_WIDTH, viewportWidth - VIEW_PAD * 2);

  if (!spot) {
    return {
      width,
      left: (viewportWidth - width) / 2,
      top: Math.max(VIEW_PAD, (viewportHeight - cardHeight) / 2),
    };
  }

  const below = spot.top + spot.height + CARD_GAP;
  const above = spot.top - CARD_GAP - cardHeight;
  const fitsBelow = below + cardHeight <= viewportHeight - VIEW_PAD;
  const fitsAbove = above >= VIEW_PAD;
  let top = fitsBelow ? below : fitsAbove ? above : clamp(spot.top, VIEW_PAD, viewportHeight - cardHeight - VIEW_PAD);
  let left = spot.left + spot.width / 2 - width / 2;

  if (!fitsBelow && !fitsAbove) {
    const right = spot.left + spot.width + CARD_GAP;
    const leftSide = spot.left - CARD_GAP - width;
    if (right + width <= viewportWidth - VIEW_PAD) {
      left = right;
      top = clamp(spot.top, VIEW_PAD, viewportHeight - cardHeight - VIEW_PAD);
    } else if (leftSide >= VIEW_PAD) {
      left = leftSide;
      top = clamp(spot.top, VIEW_PAD, viewportHeight - cardHeight - VIEW_PAD);
    }
  }

  return {
    width,
    left: clamp(left, VIEW_PAD, viewportWidth - width - VIEW_PAD),
    top: clamp(top, VIEW_PAD, viewportHeight - cardHeight - VIEW_PAD),
  };
}

export function TourGuide({
  tourId,
  steps,
  autoStart = true,
}: {
  tourId: TourId;
  steps: TourStep[];
  autoStart?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<SpotlightRect | null>(null);
  const [cardHeight, setCardHeight] = useState(220);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const step = steps[index];

  const closeTour = useCallback(() => {
    markTourComplete(tourId);
    if (tourId === "studio") {
      requestStudioTab("layers");
      if (window.matchMedia("(max-width: 960px)").matches) {
        useEditorStore.getState().setRightOpen(false);
      }
    }
    setOpen(false);
    setIndex(0);
    setSpot(null);
  }, [tourId]);

  const startTour = useCallback(() => {
    setIndex(0);
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!autoStart || hasCompletedTour(tourId)) {
      return;
    }
    const timer = window.setTimeout(() => startTour(), 280);
    return () => window.clearTimeout(timer);
  }, [autoStart, startTour, tourId]);

  useEffect(() => subscribeTourRequests((id) => {
    if (id === tourId) {
      startTour();
    }
  }), [startTour, tourId]);

  useLayoutEffect(() => {
    if (!open || !step) {
      return;
    }

    step.prepare?.();

    let cancelled = false;
    let frame = 0;
    let tries = 0;

    const measure = () => {
      if (cancelled) {
        return;
      }
      const nextSpot = readTargetRect(step.target);
      if (step.target) {
        const element = document.querySelector(`[data-tour="${step.target}"]`);
        if (element instanceof HTMLElement) {
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
      setSpot(nextSpot);
      if (cardRef.current) {
        setCardHeight(cardRef.current.getBoundingClientRect().height);
      }
      if (step.target && !nextSpot && tries < 16) {
        tries += 1;
        frame = window.requestAnimationFrame(measure);
      }
    };

    frame = window.requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) {
      return;
    }
    nextRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeTour();
        return;
      }
      if (event.key === "ArrowRight" || event.key === "Enter") {
        event.preventDefault();
        setIndex((current) => {
          if (current >= steps.length - 1) {
            queueMicrotask(() => closeTour());
            return current;
          }
          return current + 1;
        });
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeTour, open, steps.length, tourId]);

  if (!mounted || !open || !step) {
    return null;
  }

  const last = index === steps.length - 1;
  const placement = placeCard(spot, cardHeight);

  return createPortal(
    <div className="fixed inset-0 z-[80]" role="presentation">
      {spot ? (
        <div
          className="pointer-events-none absolute rounded-sm ring-2 ring-[#f6f0e7] transition-[top,left,width,height] duration-200"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            boxShadow: "0 0 0 9999px rgba(28, 25, 23, 0.55)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-[#1c1917]/45" />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="absolute border border-[#e0d4c6] bg-[#f6f0e7] p-4 shadow-[0_18px_40px_rgba(28,25,23,0.18)]"
        style={{ top: placement.top, left: placement.left, width: placement.width }}
      >
        <p className="text-[11px] tracking-[0.18em] text-[#8a8178] uppercase">
          Step {index + 1} of {steps.length}
        </p>
        <h2 id="tour-title" className="mt-2 font-heading text-2xl text-[#1c1917]">
          {step.title}
        </h2>
        <p id="tour-body" className="mt-2 text-sm leading-6 text-[#5c564e]">
          {step.body}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={closeTour}>
            Skip
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={index === 0}
              onClick={() => setIndex((current) => Math.max(0, current - 1))}
            >
              Back
            </Button>
            <Button
              ref={nextRef}
              size="sm"
              onClick={() => {
                if (last) {
                  closeTour();
                  return;
                }
                setIndex((current) => current + 1);
              }}
            >
              {last ? "Done" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
