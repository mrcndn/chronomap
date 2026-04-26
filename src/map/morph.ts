import L from 'leaflet';
import { interpolate, interpolateAll } from 'flubber';
import type { Polity, Territory } from '../state/schema';
import { territoryToGeoJsonFeature } from '../utils/geo';
import { addPopup } from './popup';
import { getPathElement, splitMultiPath, geometryToPathD, geometryScreenCentroid } from './morphUtils';

const MORPH_MS = 800;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export interface TEntry {
  layer: L.GeoJSON;
  cancel: () => void;
  fill: number;
  border: number;
  territory?: Territory;
  animating?: boolean;
}

export interface TransitionPlan {
  morphPairs: { outId: string; outEntry: TEntry; inTerritory: Territory }[];
  blobIn: Territory[];
  blobOut: { id: string; entry: TEntry }[];
}

export function planTransitions(
  outgoing: Map<string, TEntry>,
  incoming: Territory[],
): TransitionPlan {
  const plan: TransitionPlan = { morphPairs: [], blobIn: [], blobOut: [] };

  const outByPolity = new Map<string, { id: string; entry: TEntry }[]>();
  for (const [id, entry] of outgoing) {
    const polityId = entry.territory?.polityId;
    if (!polityId) continue;
    const arr = outByPolity.get(polityId) ?? [];
    arr.push({ id, entry });
    outByPolity.set(polityId, arr);
  }

  const inByPolity = new Map<string, Territory[]>();
  for (const t of incoming) {
    const arr = inByPolity.get(t.polityId) ?? [];
    arr.push(t);
    inByPolity.set(t.polityId, arr);
  }

  const matchedOutIds = new Set<string>();
  const matchedInIds = new Set<string>();

  for (const [polityId, outs] of outByPolity) {
    const ins = inByPolity.get(polityId);
    if (!ins) continue;
    for (const out of outs) {
      const outT = out.entry.territory;
      if (!outT) continue;
      const match = ins.find(inT => {
        if (matchedInIds.has(inT.id)) return false;
        return outT.yearEnd === inT.yearStart || inT.yearEnd === outT.yearStart;
      });
      if (match) {
        plan.morphPairs.push({ outId: out.id, outEntry: out.entry, inTerritory: match });
        matchedOutIds.add(out.id);
        matchedInIds.add(match.id);
      }
    }
  }

  for (const [id, entry] of outgoing) {
    if (!matchedOutIds.has(id)) plan.blobOut.push({ id, entry });
  }
  for (const t of incoming) {
    if (!matchedInIds.has(t.id)) plan.blobIn.push(t);
  }

  return plan;
}

export function executeBlobIn(
  territory: Territory,
  polity: Polity | undefined,
  map: L.Map,
  territoryGroup: L.LayerGroup,
  tMap: Map<string, TEntry>,
): void {
  const fill = polity?.fillOpacity ?? 0.35;
  const border = polity?.borderOpacity ?? 0.85;
  const color = polity?.color ?? '#888';

  const { cx, cy } = geometryScreenCentroid(map, territory.geometry);

  const feature = territoryToGeoJsonFeature(territory, polity);
  const layer = L.geoJSON(feature as GeoJSON.Feature, {
    style: { color, weight: 2, opacity: border, fillColor: color, fillOpacity: fill },
    onEachFeature: (_f, l) => addPopup(l, _f.properties),
  });
  territoryGroup.addLayer(layer);

  let timerId: number | undefined;
  const cancel = () => {
    if (timerId != null) clearTimeout(timerId);
    layer.eachLayer((l: any) => {
      const el = l.getElement?.() as HTMLElement | undefined;
      if (el) {
        el.style.transition = '';
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transformOrigin = '';
      }
    });
    const entry = tMap.get(territory.id);
    if (entry) entry.animating = false;
  };

  const entry: TEntry = { layer, cancel, fill, border, territory, animating: true };
  tMap.set(territory.id, entry);

  layer.eachLayer((l: any) => {
    const el = l.getElement?.() as HTMLElement | undefined;
    if (el) {
      el.style.transformOrigin = `${cx}px ${cy}px`;
      el.style.transform = 'scale(0)';
      el.style.opacity = '0';
      void getComputedStyle(el).opacity;
      el.style.transition = `transform ${MORPH_MS}ms cubic-bezier(0.33,1,0.68,1), opacity ${MORPH_MS}ms cubic-bezier(0.33,1,0.68,1)`;
      el.style.transform = 'scale(1)';
      el.style.opacity = '1';
      timerId = window.setTimeout(() => {
        el.style.transition = '';
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transformOrigin = '';
        entry.animating = false;
      }, MORPH_MS + 50);
    }
  });
}

export function executeBlobOut(
  entry: TEntry,
  map: L.Map,
  territoryGroup: L.LayerGroup,
): void {
  const layer = entry.layer;
  let removed = false;

  const geometry = entry.territory?.geometry;
  const origin = geometry
    ? geometryScreenCentroid(map, geometry)
    : null;

  layer.eachLayer((l: any) => {
    const el = l.getElement?.() as HTMLElement | undefined;
    if (el && !removed) {
      removed = true;
      if (origin) {
        el.style.transformOrigin = `${origin.cx}px ${origin.cy}px`;
      }
      el.style.transition = `transform ${MORPH_MS}ms cubic-bezier(0.32,0,0.67,0), opacity ${MORPH_MS}ms cubic-bezier(0.32,0,0.67,0)`;
      el.style.transform = 'scale(0)';
      el.style.opacity = '0';
      setTimeout(() => {
        territoryGroup.removeLayer(layer);
      }, MORPH_MS + 50);
    }
  });

  if (!removed) {
    territoryGroup.removeLayer(layer);
  }
}

export function executeMorph(
  outEntry: TEntry,
  inTerritory: Territory,
  polity: Polity | undefined,
  map: L.Map,
  territoryGroup: L.LayerGroup,
  tMap: Map<string, TEntry>,
): void {
  const targetFill = polity?.fillOpacity ?? 0.35;
  const targetBorder = polity?.borderOpacity ?? 0.85;
  const color = polity?.color ?? '#888';

  const feature = territoryToGeoJsonFeature(inTerritory, polity);
  const inLayer = L.geoJSON(feature as GeoJSON.Feature, {
    style: { color, weight: 2, opacity: 0, fillColor: color, fillOpacity: 0 },
    onEachFeature: (_f, l) => addPopup(l, _f.properties),
  });
  territoryGroup.addLayer(inLayer);
  tMap.set(inTerritory.id, { layer: inLayer, cancel: () => {}, fill: targetFill, border: targetBorder, territory: inTerritory, animating: true });

  const outPathEl = getPathElement(outEntry.layer);
  const fromD = outPathEl?.getAttribute('d') ?? '';
  const toD = geometryToPathD(map, inTerritory.geometry);

  if (!outPathEl || !fromD || !toD) {
    territoryGroup.removeLayer(outEntry.layer);
    inLayer.setStyle({ opacity: targetBorder, fillOpacity: targetFill });
    return;
  }

  let interp: (t: number) => string;
  try {
    const fromParts = splitMultiPath(fromD);
    const toParts = splitMultiPath(toD);
    if (fromParts.length > 1 || toParts.length > 1) {
      interp = interpolateAll(fromParts, toParts, { single: true }) as unknown as (t: number) => string;
    } else {
      interp = interpolate(fromD, toD, { maxSegmentLength: 10 });
    }
  } catch {
    territoryGroup.removeLayer(outEntry.layer);
    inLayer.setStyle({ opacity: targetBorder, fillOpacity: targetFill });
    return;
  }

  outPathEl.setAttribute('fill', color);
  outPathEl.setAttribute('stroke', color);

  const start = performance.now();
  let stopped = false;
  const inEntry = tMap.get(inTerritory.id)!;

  function finish() {
    stopped = true;
    territoryGroup.removeLayer(outEntry.layer);
    inLayer.setStyle({ opacity: targetBorder, fillOpacity: targetFill });
    inEntry.animating = false;
  }

  inEntry.cancel = () => {
    if (!stopped) finish();
  };

  function tick(now: number) {
    if (stopped) return;
    const p = Math.min((now - start) / MORPH_MS, 1);
    const e = easeInOutCubic(p);
    outPathEl!.setAttribute('d', interp(e));
    outPathEl!.setAttribute('fill-opacity', String(outEntry.fill + (targetFill - outEntry.fill) * e));
    outPathEl!.setAttribute('stroke-opacity', String(outEntry.border + (targetBorder - outEntry.border) * e));
    if (p < 1) {
      requestAnimationFrame(tick);
    } else {
      finish();
    }
  }

  requestAnimationFrame(tick);
}
