import L from 'leaflet';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import { useStore } from '../state/store';
import { clipToCoastline } from './coastline';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyLayer = any;

let map: L.Map | null = null;
let editLayer: L.FeatureGroup | null = null;
let unsub: (() => void) | null = null;

// Custom drawing state
let drawVertices: L.LatLng[] = [];
let drawMarkers: L.Marker[] = [];
let drawMidMarkers: L.Marker[] = [];
let drawShape: L.Polyline | L.Polygon | null = null;
let drawUndoStack: L.LatLng[][] = [];
let drawRedoStack: L.LatLng[][] = [];
let shouldClipToCoastline = false;

export function setClipToCoastline(clip: boolean): void {
  shouldClipToCoastline = clip;
}

export function activate(mapInstance: L.Map): void {
  map = mapInstance;

  editLayer = new L.FeatureGroup();
  map.addLayer(editLayer);

  unsub = useStore.subscribe((state, prevState) => {
    if (
      state.selectedTerritoryId !== prevState.selectedTerritoryId ||
      state.project.territories !== prevState.project.territories ||
      state.project.polities !== prevState.project.polities
    ) {
      renderSelected();
    }
  });

  renderSelected();
}

export function deactivate(): void {
  if (!map) return;

  stopDrawing();
  stopEditingInternal();

  if (editLayer) { map.removeLayer(editLayer); editLayer = null; }

  unsub?.();
  unsub = null;
  map = null;
}

// ── Custom polygon drawing ──────────────────────────────────────

export function startDrawing(): void {
  if (!map) return;
  const state = useStore.getState();
  if (!state.activeBrushPolityId || !state.activeEditEra) return;

  stopDrawing();
  stopEditingInternal();
  editLayer?.clearLayers();
  useStore.getState().setSelectedTerritory(null);

  map.on('click', onMapClickDraw);
  useStore.getState().setIsDrawingTerritory(true);
}

export function stopDrawing(): void {
  map?.off('click', onMapClickDraw);
  clearDrawVisuals();
  drawVertices = [];
  drawUndoStack = [];
  drawRedoStack = [];
  useStore.getState().setIsDrawingTerritory(false);
}

export async function finishDrawing(): Promise<void> {
  if (drawVertices.length < 3) return;

  const coords = drawVertices.map(v => [v.lng, v.lat]);
  coords.push(coords[0]);

  let geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon = {
    type: 'Polygon',
    coordinates: [coords],
  };

  if (shouldClipToCoastline) {
    const clipped = await clipToCoastline(geometry);
    if (clipped) geometry = clipped;
  }

  const state = useStore.getState();
  if (!state.activeBrushPolityId || !state.activeEditEra) return;

  const territory = state.addTerritory({
    polityId: state.activeBrushPolityId,
    yearStart: state.activeEditEra.yearStart,
    yearEnd: state.activeEditEra.yearEnd,
    geometry,
    notes: '',
  });

  map?.off('click', onMapClickDraw);
  clearDrawVisuals();
  drawVertices = [];
  drawUndoStack = [];
  drawRedoStack = [];
  useStore.getState().setIsDrawingTerritory(false);

  selectTerritory(territory.id);
}

export function undoVertex(): void {
  if (drawUndoStack.length === 0) return;
  drawRedoStack.push(drawVertices.map(v => L.latLng(v.lat, v.lng)));
  drawVertices = drawUndoStack.pop()!;
  rebuildDrawVisuals();
}

export function redoVertex(): void {
  if (drawRedoStack.length === 0) return;
  drawUndoStack.push(drawVertices.map(v => L.latLng(v.lat, v.lng)));
  drawVertices = drawRedoStack.pop()!;
  rebuildDrawVisuals();
}

function onMapClickDraw(e: L.LeafletMouseEvent): void {
  pushDrawUndo();
  drawVertices.push(e.latlng);
  rebuildDrawVisuals();
}

function pushDrawUndo(): void {
  drawUndoStack.push(drawVertices.map(v => L.latLng(v.lat, v.lng)));
  drawRedoStack = [];
}

function getDrawColor(): string {
  const state = useStore.getState();
  const polity = state.project.polities.find(p => p.id === state.activeBrushPolityId);
  return polity?.color ?? '#888';
}

function rebuildDrawVisuals(): void {
  clearDrawVisuals();
  if (!map || drawVertices.length === 0) return;

  const color = getDrawColor();

  drawVertices.forEach((v, i) => {
    const isFirst = i === 0 && drawVertices.length >= 3;
    const icon = L.divIcon({
      className: `draw-vertex${isFirst ? ' draw-vertex-first' : ''}`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });

    const marker = L.marker(v, { icon, draggable: true }).addTo(map!);

    marker.on('click', (e) => {
      L.DomEvent.stopPropagation(e as any);
      if (isFirst) {
        finishDrawing();
        return;
      }
      const btn = document.createElement('button');
      btn.textContent = 'Delete vertex';
      btn.className = 'draw-delete-btn';
      btn.addEventListener('click', () => {
        map?.closePopup();
        pushDrawUndo();
        drawVertices.splice(i, 1);
        rebuildDrawVisuals();
      });
      L.popup({ closeButton: false, className: 'draw-delete-popup', offset: [0, -8] })
        .setLatLng(marker.getLatLng())
        .setContent(btn)
        .openOn(map!);
    });

    marker.on('dragstart', () => pushDrawUndo());
    marker.on('drag', () => {
      drawVertices[i] = marker.getLatLng();
      updateDrawShape();
      updateMidMarkerPositions();
    });

    drawMarkers.push(marker);
  });

  for (let i = 0; i < drawVertices.length - 1; i++) {
    addMidMarker(i, i + 1);
  }
  if (drawVertices.length >= 3) {
    addMidMarker(drawVertices.length - 1, 0);
  }

  if (drawVertices.length >= 3) {
    drawShape = L.polygon(drawVertices, {
      color, weight: 2, fillColor: color, fillOpacity: 0.15, dashArray: '6 4',
    }).addTo(map);
  } else if (drawVertices.length >= 2) {
    drawShape = L.polyline(drawVertices, {
      color, weight: 2, dashArray: '6 4',
    }).addTo(map);
  }

  drawMarkers.forEach(m => m.setZIndexOffset(1000));
}

function addMidMarker(fromIdx: number, toIdx: number): void {
  if (!map) return;
  const from = drawVertices[fromIdx];
  const to = drawVertices[toIdx];
  const mid = L.latLng((from.lat + to.lat) / 2, (from.lng + to.lng) / 2);

  const icon = L.divIcon({
    className: 'draw-midpoint',
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });

  const marker = L.marker(mid, { icon }).addTo(map);

  marker.on('click', (e) => {
    L.DomEvent.stopPropagation(e as any);
    pushDrawUndo();
    const insertIdx = toIdx === 0 ? drawVertices.length : toIdx;
    drawVertices.splice(insertIdx, 0, mid);
    rebuildDrawVisuals();
  });

  drawMidMarkers.push(marker);
}

function updateDrawShape(): void {
  if (drawShape) drawShape.setLatLngs(drawVertices);
}

function updateMidMarkerPositions(): void {
  let midIdx = 0;
  for (let i = 0; i < drawVertices.length - 1 && midIdx < drawMidMarkers.length; i++, midIdx++) {
    const from = drawVertices[i];
    const to = drawVertices[i + 1];
    drawMidMarkers[midIdx].setLatLng(L.latLng((from.lat + to.lat) / 2, (from.lng + to.lng) / 2));
  }
  if (drawVertices.length >= 3 && midIdx < drawMidMarkers.length) {
    const from = drawVertices[drawVertices.length - 1];
    const to = drawVertices[0];
    drawMidMarkers[midIdx].setLatLng(L.latLng((from.lat + to.lat) / 2, (from.lng + to.lng) / 2));
  }
}

function clearDrawVisuals(): void {
  if (!map) return;
  drawMarkers.forEach(m => map!.removeLayer(m));
  drawMarkers = [];
  drawMidMarkers.forEach(m => map!.removeLayer(m));
  drawMidMarkers = [];
  if (drawShape) { map.removeLayer(drawShape); drawShape = null; }
  map.closePopup();
}

// ── Leaflet Draw edit mode (for existing territories) ───────────

export function startEditing(): void {
  const state = useStore.getState();
  if (!state.selectedTerritoryId || !editLayer) return;
  useStore.getState().setIsEditingTerritory(true);
  editLayer.eachLayer((layer: AnyLayer) => {
    if (layer.editing) layer.editing.enable();
  });
}

export function saveEditing(): void {
  const state = useStore.getState();
  if (!state.selectedTerritoryId || !editLayer) return;

  editLayer.eachLayer((layer: AnyLayer) => {
    if (layer.editing) layer.editing.disable();
    const geoJson = (layer as L.Polygon).toGeoJSON();
    useStore.getState().updateTerritory(state.selectedTerritoryId!, {
      geometry: geoJson.geometry as GeoJSON.Polygon,
    });
  });

  useStore.getState().setIsEditingTerritory(false);
}

export function stopEditing(): void {
  stopEditingInternal();
  useStore.getState().setIsEditingTerritory(false);
}

function stopEditingInternal(): void {
  if (!editLayer) return;
  editLayer.eachLayer((layer: AnyLayer) => {
    if (layer.editing) layer.editing.disable();
  });
}

export function deleteSelectedTerritory(): void {
  const state = useStore.getState();
  if (!state.selectedTerritoryId) return;
  useStore.getState().deleteTerritory(state.selectedTerritoryId);
  editLayer?.clearLayers();
}

export function selectTerritory(id: string | null): void {
  stopEditingInternal();
  editLayer?.clearLayers();
  useStore.getState().setSelectedTerritory(id);
  renderSelected();
}

// ── Rendering — only the selected territory ─────────────────────

function renderSelected(): void {
  if (!editLayer) return;
  editLayer.clearLayers();

  const state = useStore.getState();
  const id = state.selectedTerritoryId;
  if (!id) return;

  const territory = state.project.territories.find(t => t.id === id);
  if (!territory) return;

  const polity = state.project.polities.find(p => p.id === territory.polityId);
  const color = polity?.color ?? '#888';

  const geoLayer = L.geoJSON(territory.geometry, {
    style: { color, weight: 3, fillColor: color, fillOpacity: 0.45 },
  });
  geoLayer.eachLayer(l => editLayer?.addLayer(l));

  // Zoom to selected territory
  const bounds = geoLayer.getBounds();
  if (bounds.isValid() && map) {
    map.fitBounds(bounds, { padding: [60, 60], maxZoom: 8 });
  }
}
