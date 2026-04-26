export type PolityType =
  | 'empire'
  | 'kingdom'
  | 'sultanate'
  | 'republic'
  | 'duchy'
  | 'principality'
  | 'tribe'
  | 'city-state'
  | 'other';

export type LandmarkIcon =
  | 'city'
  | 'capital'
  | 'fort'
  | 'port'
  | 'monastery'
  | 'battle';

export interface Polity {
  id: string;
  name: string;
  type: PolityType;
  color: string;
  fillOpacity: number;
  borderOpacity: number;
  description: string;
}

export interface Era {
  id: string;
  name: string;
  yearStart: number;
  yearEnd: number;
  color: string;
  description: string;
}

export interface Territory {
  id: string;
  polityId: string;
  yearStart: number;
  yearEnd: number;
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon;
  notes: string;
}

export interface Landmark {
  id: string;
  name: string;
  coords: [number, number];
  yearStart: number;
  yearEnd: number | null;
  polityId: string | null;
  icon: LandmarkIcon;
  description: string;
}

export interface ReferenceImage {
  id: string;
  name: string;
  src: string;
  opacity: number;
  corners: [[number, number], [number, number], [number, number], [number, number]];
  visible: boolean;
  gcps?: { imagePoint: [number, number]; mapPoint: [number, number] }[];
}

export interface ProjectMeta {
  name: string;
  version: string;
  createdAt: string;
  yearMin: number;
  yearMax: number;
  defaultYear: number;
  defaultView: {
    center: [number, number];
    zoom: number;
  };
}

export interface ChronoMapProject {
  meta: ProjectMeta;
  polities: Polity[];
  eras: Era[];
  territories: Territory[];
  landmarks: Landmark[];
  referenceImages: ReferenceImage[];
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function createEmptyProject(): ChronoMapProject {
  return {
    meta: {
      name: 'Untitled Project',
      version: '1.0',
      createdAt: new Date().toISOString().split('T')[0],
      yearMin: 0,
      yearMax: 2000,
      defaultYear: 1000,
      defaultView: { center: [40, 30], zoom: 5 },
    },
    polities: [],
    eras: [],
    territories: [],
    landmarks: [],
    referenceImages: [],
  };
}
