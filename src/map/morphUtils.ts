import L from 'leaflet';
import centroid from '@turf/centroid';
import { polygon, multiPolygon } from '@turf/helpers';

export function getPathElement(layer: L.GeoJSON): SVGPathElement | null {
  let el: SVGPathElement | null = null;
  layer.eachLayer((l: any) => {
    const e = l.getElement?.() as SVGPathElement | undefined;
    if (e) el = e;
  });
  return el;
}

export function splitMultiPath(d: string): string[] {
  return d.split(/(?=M)/).filter(Boolean);
}

function ringToPathD(map: L.Map, ring: GeoJSON.Position[]): string {
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const pt = map.latLngToLayerPoint([ring[i][1], ring[i][0]]);
    d += i === 0 ? `M${pt.x} ${pt.y}` : `L${pt.x} ${pt.y}`;
  }
  return d + 'z';
}

export function geometryToPathD(
  map: L.Map,
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon,
): string {
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.map(ring => ringToPathD(map, ring)).join('');
  }
  return geometry.coordinates
    .map(poly => poly.map(ring => ringToPathD(map, ring)).join(''))
    .join('');
}

export function geometryScreenCentroid(
  map: L.Map,
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon,
): { cx: number; cy: number } {
  const feature =
    geometry.type === 'Polygon'
      ? polygon(geometry.coordinates)
      : multiPolygon(geometry.coordinates);
  const c = centroid(feature);
  const [lng, lat] = c.geometry.coordinates;
  const pt = map.latLngToLayerPoint([lat, lng]);
  return { cx: pt.x, cy: pt.y };
}
