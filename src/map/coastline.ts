import { polygon, multiPolygon, featureCollection } from '@turf/helpers';
import intersect from '@turf/intersect';
import type { Feature, Polygon, MultiPolygon } from 'geojson';

let landFeature: Feature<Polygon | MultiPolygon> | null = null;
let loadPromise: Promise<Feature<Polygon | MultiPolygon>> | null = null;

function loadLand(): Promise<Feature<Polygon | MultiPolygon>> {
  if (landFeature) return Promise.resolve(landFeature);
  if (loadPromise) return loadPromise;

  loadPromise = fetch(new URL('/data/ne_50m_land.geojson', import.meta.url))
    .then(r => r.json())
    .then((fc: GeoJSON.FeatureCollection) => {
      const coords: GeoJSON.Position[][][] = [];
      for (const f of fc.features) {
        if (f.geometry.type === 'Polygon') {
          coords.push(f.geometry.coordinates);
        } else if (f.geometry.type === 'MultiPolygon') {
          coords.push(...f.geometry.coordinates);
        }
      }
      landFeature = coords.length === 1
        ? polygon(coords[0]) as Feature<Polygon>
        : multiPolygon(coords) as Feature<MultiPolygon>;
      return landFeature;
    });

  return loadPromise;
}

export async function clipToCoastline(geom: GeoJSON.Polygon | GeoJSON.MultiPolygon): Promise<GeoJSON.Polygon | GeoJSON.MultiPolygon | null> {
  const land = await loadLand();
  const drawn = geom.type === 'MultiPolygon'
    ? multiPolygon(geom.coordinates) as Feature<MultiPolygon>
    : polygon(geom.coordinates) as Feature<Polygon>;
  const fc = featureCollection([drawn, land]);
  const result = intersect(fc);
  if (!result) return null;
  return result.geometry;
}
