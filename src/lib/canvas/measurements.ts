import type { MeasurementGuides } from "@/types/studio";

export function defaultMeasurements(height: number): MeasurementGuides {
  return {
    visible: false,
    bust: Math.round(height * 0.28),
    waist: Math.round(height * 0.4),
    hip: Math.round(height * 0.5),
    hem: Math.round(height * 0.86),
  };
}

export function normalizeMeasurements(
  measurements: MeasurementGuides | undefined,
  height: number,
): MeasurementGuides {
  return { ...defaultMeasurements(height), ...measurements };
}
