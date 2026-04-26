import type { Polity, Territory } from '../state/schema';

function chaikinRing(ring: GeoJSON.Position[], iterations: number): GeoJSON.Position[] {
  let pts = ring.slice(0, -1);
  for (let iter = 0; iter < iterations; iter++) {
    const next: GeoJSON.Position[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push(
        [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]],
        [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]],
      );
    }
    pts = next;
  }
  pts.push(pts[0]);
  return pts;
}

export function smoothGeometry(
  geom: GeoJSON.Polygon | GeoJSON.MultiPolygon,
  iterations = 2,
): GeoJSON.Polygon | GeoJSON.MultiPolygon {
  if (geom.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geom.coordinates.map(ring => chaikinRing(ring, iterations)),
    };
  }
  return {
    type: 'MultiPolygon',
    coordinates: geom.coordinates.map(poly =>
      poly.map(ring => chaikinRing(ring, iterations)),
    ),
  };
}

export function territoryToGeoJsonFeature(
  territory: Territory,
  polity: Polity | undefined,
) {
  return {
    type: 'Feature' as const,
    properties: {
      territoryId: territory.id,
      polityId: territory.polityId,
      color: polity?.color ?? '#888',
      fillOpacity: polity?.fillOpacity ?? 0.35,
      borderOpacity: polity?.borderOpacity ?? 0.85,
      polityName: polity?.name ?? 'Unknown',
      polityType: polity?.type ?? '',
      polityDescription: polity?.description ?? '',
      yearStart: territory.yearStart,
      yearEnd: territory.yearEnd,
      notes: territory.notes,
    },
    geometry: territory.geometry,
  };
}
