export interface CroquisTemplate {
  id: string;
  name: string;
  pose: string;
  src: string;
  width: number;
  height: number;
}

export const CROQUIS_TEMPLATES: CroquisTemplate[] = [
  {
    id: "front-standing",
    name: "Front standing",
    pose: "Elongated front view for daywear and tailoring.",
    src: "/croquis/front-standing.svg",
    width: 400,
    height: 900,
  },
  {
    id: "three-quarter",
    name: "Three-quarter",
    pose: "Turned stance for volume, lapels, and drape.",
    src: "/croquis/three-quarter.svg",
    width: 400,
    height: 900,
  },
  {
    id: "back-standing",
    name: "Back standing",
    pose: "Rear view for closures, yokes, and trains.",
    src: "/croquis/back-standing.svg",
    width: 400,
    height: 900,
  },
  {
    id: "walking",
    name: "Walking",
    pose: "Stride pose for movement and hem behavior.",
    src: "/croquis/walking.svg",
    width: 420,
    height: 900,
  },
  {
    id: "seated",
    name: "Seated",
    pose: "Seated figure for occasionwear and separates.",
    src: "/croquis/seated.svg",
    width: 460,
    height: 820,
  },
];
