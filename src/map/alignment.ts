import L from 'leaflet';
import { useStore } from '../state/store';
import type { ReferenceImage } from '../state/schema';
import { PerspectiveImageOverlay } from './perspective';
import { WarpedImageOverlay } from './warp';

interface PerspectiveEntry {
  id: string;
  type: 'perspective';
  overlay: PerspectiveImageOverlay;
  cornerMarkers: L.Marker[];
  centerMarker: L.Marker;
}

interface WarpedEntry {
  id: string;
  type: 'warped';
  overlay: WarpedImageOverlay;
}

type OverlayEntry = PerspectiveEntry | WarpedEntry;

let mapInstance: L.Map | null = null;
const overlays: OverlayEntry[] = [];
let viewUnsub: (() => void) | null = null;
let editUnsub: (() => void) | null = null;
let skipRebuild = false;
let editActive = false;
let gcpHidden = false;

export function initImageOverlays(map: L.Map): void {
  mapInstance = map;

  viewUnsub = useStore.subscribe((state, prevState) => {
    if (skipRebuild) return;
    if (state.project.referenceImages !== prevState.project.referenceImages) {
      const prev = prevState.project.referenceImages;
      const curr = state.project.referenceImages;
      const sameStructure =
        curr.length === prev.length &&
        curr.every((img, i) => img.id === prev[i].id);

      const srcChanged = sameStructure && curr.some((img, i) => img.src !== prev[i].src);

      if (sameStructure && !srcChanged) {
        syncOverlayData(curr);
      } else {
        rebuildOverlays();
      }
    }
  });

  rebuildOverlays();
}

export function disposeImageOverlays(): void {
  clearOverlays();
  viewUnsub?.();
  viewUnsub = null;
  gcpHidden = false;
  mapInstance = null;
}

export function activate(map: L.Map): void {
  mapInstance = map;
  editActive = true;

  for (const entry of overlays) {
    if (entry.type !== 'perspective') continue;
    const img = useStore.getState().project.referenceImages.find(r => r.id === entry.id);
    if (img?.visible) {
      entry.cornerMarkers.forEach(m => m.addTo(map));
      entry.centerMarker.addTo(map);
    }
  }

  editUnsub = useStore.subscribe((state, prevState) => {
    if (skipRebuild) return;
    if (state.selectedImageId !== prevState.selectedImageId) {
      updateHandleVisibility(state.selectedImageId);
    }
  });

  updateHandleVisibility(useStore.getState().selectedImageId);
}

export function deactivate(): void {
  editActive = false;
  editUnsub?.();
  editUnsub = null;

  const map = mapInstance;
  if (map) {
    for (const entry of overlays) {
      if (entry.type !== 'perspective') continue;
      entry.cornerMarkers.forEach(m => map.removeLayer(m));
      map.removeLayer(entry.centerMarker);
    }
  }

  useStore.getState().setSelectedImage(null);
}

export function nudgeSelected(dlat: number, dlng: number): void {
  const state = useStore.getState();
  if (!state.selectedImageId) return;
  const img = state.project.referenceImages.find(r => r.id === state.selectedImageId);
  if (!img) return;

  if (img.gcps && img.gcps.length > 0) {
    const newGcps = img.gcps.map(g => ({
      imagePoint: g.imagePoint,
      mapPoint: [g.mapPoint[0] + dlat, g.mapPoint[1] + dlng] as [number, number],
    }));
    state.updateReferenceImage(state.selectedImageId, { gcps: newGcps });
  } else {
    const newCorners = img.corners.map(([lat, lng]) =>
      [lat + dlat, lng + dlng] as [number, number],
    ) as ReferenceImage['corners'];
    state.updateReferenceImage(state.selectedImageId, { corners: newCorners });
  }
}

export async function addImageFromFile(file: File): Promise<void> {
  const src = await fileToBase64(file);
  const map = mapInstance;
  if (!map) return;

  const center = map.getCenter();
  const zoom = map.getZoom();
  const spread = 5 / Math.pow(2, zoom - 5);

  const corners: ReferenceImage['corners'] = [
    [center.lat + spread, center.lng - spread * 1.5],
    [center.lat + spread, center.lng + spread * 1.5],
    [center.lat - spread, center.lng + spread * 1.5],
    [center.lat - spread, center.lng - spread * 1.5],
  ];

  const img = useStore.getState().addReferenceImage({
    name: file.name, src, opacity: 0.5, corners, visible: true,
  });

  useStore.getState().setSelectedImage(img.id);
}

export function setImageOpacity(id: string, opacity: number): void {
  const entry = overlays.find(e => e.id === id);
  if (entry) entry.overlay.setOpacity(opacity);
  skipRebuild = true;
  useStore.getState().updateReferenceImage(id, { opacity });
  skipRebuild = false;
}

export function setImageVisibility(id: string, visible: boolean): void {
  const map = mapInstance;
  if (!map) return;
  const entry = overlays.find(e => e.id === id);
  if (entry) {
    if (visible) {
      entry.overlay.addTo(map);
      if (entry.type === 'perspective' && editActive) {
        entry.cornerMarkers.forEach(m => m.addTo(map));
        entry.centerMarker.addTo(map);
      }
    } else {
      map.removeLayer(entry.overlay);
      if (entry.type === 'perspective') {
        entry.cornerMarkers.forEach(m => map.removeLayer(m));
        map.removeLayer(entry.centerMarker);
      }
    }
  }
  skipRebuild = true;
  useStore.getState().updateReferenceImage(id, { visible });
  skipRebuild = false;
}

function syncOverlayData(images: ReferenceImage[]): void {
  for (const img of images) {
    const entry = overlays.find(e => e.id === img.id);
    if (!entry) continue;

    const shouldBeWarped = img.gcps && img.gcps.length >= 3;
    if ((shouldBeWarped && entry.type === 'perspective') || (!shouldBeWarped && entry.type === 'warped')) {
      rebuildOverlays();
      return;
    }

    entry.overlay.setOpacity(img.opacity);

    if (entry.type === 'perspective') {
      const corners = img.corners.map(([lat, lng]) => L.latLng(lat, lng));
      entry.overlay.setCorners(corners);
      entry.overlay.setVisible(img.visible);
      corners.forEach((c, i) => entry.cornerMarkers[i].setLatLng(c));
      entry.centerMarker.setLatLng(computeCenter(corners));
    } else {
      entry.overlay.setVisible(img.visible);
      if (img.gcps) entry.overlay.setGCPs(img.gcps);
    }
  }
  if (editActive) {
    updateHandleVisibility(useStore.getState().selectedImageId);
  }
}

function rebuildOverlays(): void {
  clearOverlays();
  const map = mapInstance;
  if (!map) return;

  const state = useStore.getState();
  const selectedId = editActive ? state.selectedImageId : null;
  for (const img of state.project.referenceImages) {
    createOverlay(map, img, selectedId);
  }
}

function createOverlay(map: L.Map, img: ReferenceImage, selectedImageId: string | null): void {
  if (img.gcps && img.gcps.length >= 3) {
    createWarpedOverlay(map, img);
  } else {
    createPerspectiveOverlay(map, img, selectedImageId);
  }
}

function createWarpedOverlay(map: L.Map, img: ReferenceImage): void {
  const overlay = new WarpedImageOverlay(img.src, img.gcps!, {
    opacity: img.opacity,
    visible: img.visible,
  });

  if (img.visible && !gcpHidden) overlay.addTo(map);

  overlays.push({ id: img.id, type: 'warped', overlay });
}

function createPerspectiveOverlay(map: L.Map, img: ReferenceImage, selectedImageId: string | null): void {
  const corners = img.corners.map(([lat, lng]) => L.latLng(lat, lng));

  const overlay = new PerspectiveImageOverlay(img.src, corners, {
    opacity: img.opacity,
    visible: img.visible,
  });

  if (img.visible && !gcpHidden) overlay.addTo(map);

  const isSelected = img.id === selectedImageId;

  const cornerIcon = L.divIcon({
    className: 'alignment-corner',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

  const cornerMarkers = corners.map((corner, idx) => {
    const marker = L.marker(corner, {
      icon: cornerIcon,
      draggable: true,
      opacity: isSelected ? 1 : 0,
    });

    if (editActive && img.visible && !gcpHidden) {
      marker.addTo(map);
      if (!isSelected) marker.dragging!.disable();
    }

    marker.on('click', () => {
      if (!editActive) return;
      const cur = useStore.getState().selectedImageId;
      useStore.getState().setSelectedImage(cur === img.id ? null : img.id);
    });

    marker.on('drag', () => {
      const pos = marker.getLatLng();
      const cur = overlay.getCorners();
      cur[idx] = pos;
      overlay.setCorners(cur);
      centerMarker.setLatLng(computeCenter(cur));
    });

    marker.on('dragend', () => {
      const cur = overlay.getCorners();
      const storeCorners = cur.map(c => [c.lat, c.lng] as [number, number]) as ReferenceImage['corners'];
      skipRebuild = true;
      useStore.getState().updateReferenceImage(img.id, { corners: storeCorners });
      skipRebuild = false;
    });

    return marker;
  });

  const centerIcon = L.divIcon({
    className: 'alignment-center-handle',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });

  const centerMarker = L.marker(computeCenter(corners), {
    icon: centerIcon,
    draggable: true,
    opacity: isSelected ? 1 : 0,
  });

  if (editActive && img.visible && !gcpHidden) {
    centerMarker.addTo(map);
    if (!isSelected) centerMarker.dragging!.disable();
  }

  centerMarker.on('click', () => {
    if (!editActive) return;
    const cur = useStore.getState().selectedImageId;
    useStore.getState().setSelectedImage(cur === img.id ? null : img.id);
  });

  let dragStartCorners: L.LatLng[] | null = null;
  let dragStartPos: L.LatLng | null = null;

  centerMarker.on('dragstart', () => {
    dragStartCorners = overlay.getCorners();
    dragStartPos = centerMarker.getLatLng();
  });

  centerMarker.on('drag', () => {
    if (!dragStartCorners || !dragStartPos) return;
    const pos = centerMarker.getLatLng();
    const dlat = pos.lat - dragStartPos.lat;
    const dlng = pos.lng - dragStartPos.lng;

    const newCorners = dragStartCorners.map(c => L.latLng(c.lat + dlat, c.lng + dlng));
    overlay.setCorners(newCorners);
    newCorners.forEach((c, i) => cornerMarkers[i].setLatLng(c));
  });

  centerMarker.on('dragend', () => {
    const cur = overlay.getCorners();
    const storeCorners = cur.map(c => [c.lat, c.lng] as [number, number]) as ReferenceImage['corners'];
    skipRebuild = true;
    useStore.getState().updateReferenceImage(img.id, { corners: storeCorners });
    skipRebuild = false;
    dragStartCorners = null;
    dragStartPos = null;
  });

  overlays.push({ id: img.id, type: 'perspective', overlay, cornerMarkers, centerMarker });
}

function updateHandleVisibility(selectedImageId: string | null): void {
  for (const entry of overlays) {
    if (entry.type !== 'perspective') continue;
    const isSelected = entry.id === selectedImageId;
    entry.cornerMarkers.forEach(m => {
      m.setOpacity(isSelected ? 1 : 0);
      if (m.dragging) {
        if (isSelected) m.dragging.enable(); else m.dragging.disable();
      }
    });
    entry.centerMarker.setOpacity(isSelected ? 1 : 0);
    if (entry.centerMarker.dragging) {
      if (isSelected) entry.centerMarker.dragging.enable(); else entry.centerMarker.dragging.disable();
    }
  }
}

function computeCenter(corners: L.LatLng[]): L.LatLng {
  const lat = corners.reduce((s, c) => s + c.lat, 0) / corners.length;
  const lng = corners.reduce((s, c) => s + c.lng, 0) / corners.length;
  return L.latLng(lat, lng);
}

export function showOverlayById(id: string): void {
  const map = mapInstance;
  if (!map) return;
  const entry = overlays.find(e => e.id === id);
  if (!entry) return;
  if (!map.hasLayer(entry.overlay)) entry.overlay.addTo(map);
}

export function hideOverlayById(id: string): void {
  const map = mapInstance;
  if (!map) return;
  const entry = overlays.find(e => e.id === id);
  if (!entry) return;
  if (map.hasLayer(entry.overlay)) map.removeLayer(entry.overlay);
}

export function setOverlayOpacityById(id: string, opacity: number): void {
  const entry = overlays.find(e => e.id === id);
  if (entry) entry.overlay.setOpacity(opacity);
}

export function hideAllOverlays(): void {
  gcpHidden = true;
  const map = mapInstance;
  if (!map) return;
  for (const entry of overlays) {
    map.removeLayer(entry.overlay);
    if (entry.type === 'perspective') {
      entry.cornerMarkers.forEach(m => map.removeLayer(m));
      map.removeLayer(entry.centerMarker);
    }
  }
}

export function showVisibleOverlays(): void {
  gcpHidden = false;
  const map = mapInstance;
  if (!map) return;
  const images = useStore.getState().project.referenceImages;
  for (const entry of overlays) {
    const img = images.find(r => r.id === entry.id);
    if (!img?.visible) continue;
    entry.overlay.addTo(map);
    if (entry.type === 'perspective' && editActive) {
      entry.cornerMarkers.forEach(m => m.addTo(map));
      entry.centerMarker.addTo(map);
    }
  }
}

function clearOverlays(): void {
  const map = mapInstance;
  if (!map) return;
  for (const entry of overlays) {
    map.removeLayer(entry.overlay);
    if (entry.type === 'perspective') {
      entry.cornerMarkers.forEach(m => map.removeLayer(m));
      map.removeLayer(entry.centerMarker);
    }
  }
  overlays.length = 0;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target!.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
