import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Landmark, Polity, Territory } from '../state/schema';
import { territoryToGeoJsonFeature } from '../utils/geo';
import { addPopup } from './popup';
import {
  planTransitions,
  executeBlobIn,
  executeBlobOut,
  executeMorph,
  type TEntry,
} from './morph';

const LANDMARK_ICONS: Record<string, string> = {
  city: '\u{1F3D8}',
  capital: '⭐',
  fort: '\u{1F3F0}',
  port: '⚓',
  monastery: '⛪',
  battle: '⚔',
};

const FADE_MS = 400;

let territoryGroup: L.LayerGroup | null = null;
let landmarkGroup: L.LayerGroup | null = null;
let mapInstance: L.Map | null = null;

const tMap = new Map<string, TEntry>();
const lMap = new Map<string, L.Marker>();

function ease(t: number): number {
  return t * (2 - t);
}

function animFade(
  layer: L.GeoJSON,
  f0: number,
  f1: number,
  b0: number,
  b1: number,
  cb?: () => void,
): () => void {
  const start = performance.now();
  let stopped = false;
  function tick(now: number) {
    if (stopped) return;
    const p = Math.min((now - start) / FADE_MS, 1);
    const e = ease(p);
    layer.setStyle({
      fillOpacity: f0 + (f1 - f0) * e,
      opacity: b0 + (b1 - b0) * e,
    });
    if (p < 1) requestAnimationFrame(tick);
    else cb?.();
  }
  requestAnimationFrame(tick);
  return () => {
    stopped = true;
  };
}


export function initLayers(map: L.Map): void {
  mapInstance = map;
  territoryGroup = L.layerGroup().addTo(map);
  landmarkGroup = L.layerGroup().addTo(map);
  map.on('zoomstart', () => {
    for (const entry of tMap.values()) {
      if (entry.animating) entry.cancel();
    }
  });
}

export function renderTerritories(
  territories: Territory[],
  polities: Polity[],
  _allTerritories?: Territory[],
  animate = true,
): void {
  if (!territoryGroup) return;

  const polityOf = new Map(polities.map(p => [p.id, p]));
  const nextIds = new Set(territories.map(t => t.id));

  const outgoing = new Map<string, TEntry>();
  for (const [id, e] of tMap) {
    if (!nextIds.has(id)) outgoing.set(id, e);
  }

  const incoming = territories.filter(t => !tMap.has(t.id));

  const morphHandledIds = new Set<string>();

  if (animate && mapInstance && (outgoing.size > 0 || incoming.length > 0)) {
    const plan = planTransitions(outgoing, incoming);

    for (const p of plan.morphPairs) {
      morphHandledIds.add(p.inTerritory.id);
      const polity = polityOf.get(p.inTerritory.polityId);
      executeMorph(p.outEntry, p.inTerritory, polity, mapInstance!, territoryGroup!, tMap);
      tMap.delete(p.outId);
    }

    for (const t of plan.blobIn) {
      morphHandledIds.add(t.id);
      const polity = polityOf.get(t.polityId);
      executeBlobIn(t, polity, mapInstance!, territoryGroup!, tMap);
    }

    for (const b of plan.blobOut) {
      executeBlobOut(b.entry, mapInstance!, territoryGroup!);
      tMap.delete(b.id);
    }

    for (const [id, e] of outgoing) {
      if (tMap.has(id)) continue;
      if (plan.morphPairs.some(p => p.outId === id)) continue;
      if (plan.blobOut.some(bo => bo.id === id)) continue;
      e.cancel();
      const ref = e.layer;
      animFade(ref, e.fill, 0, e.border, 0, () => {
        territoryGroup!.removeLayer(ref);
      });
      tMap.delete(id);
    }
  } else {
    for (const [id, e] of outgoing) {
      e.cancel();
      territoryGroup.removeLayer(e.layer);
      tMap.delete(id);
    }
  }

  for (const t of territories) {
    if (morphHandledIds.has(t.id)) continue;

    const polity = polityOf.get(t.polityId);
    const fill = polity?.fillOpacity ?? 0.35;
    const border = polity?.borderOpacity ?? 0.85;
    const color = polity?.color ?? '#888';

    if (tMap.has(t.id)) {
      const e = tMap.get(t.id)!;
      if (e.animating) continue;
      e.cancel();
      e.layer.setStyle({ color, fillColor: color, fillOpacity: fill, opacity: border });
      e.fill = fill;
      e.border = border;
      e.territory = t;
      e.cancel = () => {};
    } else if (!animate || !mapInstance) {
      const feature = territoryToGeoJsonFeature(t, polity);
      const layer = L.geoJSON(feature as GeoJSON.Feature, {
        style: { color, weight: 2, opacity: border, fillColor: color, fillOpacity: fill },
        onEachFeature: (_f, l) => addPopup(l, _f.properties),
      });
      territoryGroup.addLayer(layer);
      tMap.set(t.id, { layer, cancel: () => {}, fill, border, territory: t });
    }
  }
}

export function renderLandmarks(
  landmarks: Landmark[],
  getPolityById: (id: string) => Polity | undefined,
  animate = true,
): void {
  if (!landmarkGroup) return;
  const nextIds = new Set(landmarks.map(l => l.id));

  for (const [id, marker] of lMap) {
    if (nextIds.has(id)) continue;
    if (animate) {
      const el = marker.getElement();
      if (el) {
        el.classList.add('landmark-exit');
        const ref = marker;
        setTimeout(() => landmarkGroup!.removeLayer(ref), FADE_MS);
      } else {
        landmarkGroup.removeLayer(marker);
      }
    } else {
      landmarkGroup.removeLayer(marker);
    }
    lMap.delete(id);
  }

  for (const landmark of landmarks) {
    if (lMap.has(landmark.id)) continue;
    const polity = landmark.polityId ? getPolityById(landmark.polityId) : undefined;
    const iconChar = LANDMARK_ICONS[landmark.icon] ?? '\u{1F4CD}';
    const color = polity?.color ?? '#666';
    const icon = L.divIcon({
      className: `chronomap-landmark${animate ? ' landmark-enter' : ''}`,
      html: `<span class="landmark-icon" style="color:${color}">${iconChar}</span>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    const marker = L.marker(landmark.coords, { icon });
    let tooltipContent = `<strong>${landmark.name}</strong>`;
    if (landmark.description) tooltipContent += `<br>${landmark.description}`;
    marker.bindTooltip(tooltipContent);
    landmarkGroup.addLayer(marker);
    lMap.set(landmark.id, marker);

    if (animate) {
      const el = marker.getElement();
      if (el) {
        void el.offsetHeight;
        el.classList.remove('landmark-enter');
      }
    }
  }
}
