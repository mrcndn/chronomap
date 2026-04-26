import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useStore } from '../state/store';
import { initLayers, renderTerritories, renderLandmarks } from '../map/renderer';
import * as territoryMode from '../map/territory';
import * as alignmentMode from '../map/alignment';
import { isActiveAtYear } from '../utils/time';

let gcpMapMarkers: L.Marker[] = [];

function clearGCPMapMarkers(map: L.Map) {
  gcpMapMarkers.forEach(m => map.removeLayer(m));
  gcpMapMarkers = [];
}

function renderGCPMapMarkers(map: L.Map) {
  clearGCPMapMarkers(map);
  const { gcpPairs } = useStore.getState();
  for (let i = 0; i < gcpPairs.length; i++) {
    const [lat, lng] = gcpPairs[i].mapPoint;
    const icon = L.divIcon({
      className: 'gcp-marker gcp-marker-map',
      html: `${i + 1}`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    const marker = L.marker([lat, lng], { icon, interactive: false }).addTo(map);
    gcpMapMarkers.push(marker);
  }
}

export function MapView() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const originalParentRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const map = L.map(mapRef.current, { zoomControl: true, attributionControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);

    initLayers(map);
    alignmentMode.initImageOverlays(map);

    const meta = useStore.getState().project.meta;
    map.setView(meta.defaultView.center, meta.defaultView.zoom);

    mapInstanceRef.current = map;

    const gcpUnsub = useStore.subscribe((state, prevState) => {
      if (prevState.alignMode === 'gcp' && state.alignMode !== 'gcp') {
        const mapEl = mapRef.current;
        if (mapEl && originalParentRef.current && mapEl.parentElement !== originalParentRef.current) {
          originalParentRef.current.appendChild(mapEl);
          mapEl.style.position = '';
          mapEl.style.inset = '';
          mapEl.style.flex = '1';
          originalParentRef.current = null;
          setTimeout(() => map.invalidateSize(), 50);
        }
      }
    });

    return () => {
      gcpUnsub();
      alignmentMode.disposeImageOverlays();
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  const currentYear = useStore(s => s.currentYear);
  const territories = useStore(s => s.project.territories);
  const polities = useStore(s => s.project.polities);
  const landmarks = useStore(s => s.project.landmarks);
  const sidebarTab = useStore(s => s.sidebarTab);
  const alignMode = useStore(s => s.alignMode);
  const hiddenPolityIds = useStore(s => s.hiddenPolityIds);

  const prevTabRef = useRef(sidebarTab);
  const prevAlignRef = useRef(alignMode);

  useEffect(() => {
    if (!mapInstanceRef.current) return;

    const tabChanged = prevTabRef.current !== sidebarTab;
    const alignChanged = prevAlignRef.current !== alignMode;
    prevTabRef.current = sidebarTab;
    prevAlignRef.current = alignMode;

    const animate = !tabChanged && !alignChanged;

    if (alignMode === 'gcp') {
      renderTerritories([], polities, territories, false);
      renderLandmarks([], () => undefined, false);
    } else if (sidebarTab === 'territories') {
      renderTerritories([], polities, territories, false);
      const activeLandmarks = landmarks.filter(l => isActiveAtYear(l, currentYear));
      renderLandmarks(activeLandmarks, (id) => polities.find(p => p.id === id), false);
    } else {
      const activeTerritories = territories.filter(t =>
        isActiveAtYear(t, currentYear) && !hiddenPolityIds.includes(t.polityId),
      );
      renderTerritories(activeTerritories, polities, territories, animate);
      const activeLandmarks = landmarks.filter(l =>
        isActiveAtYear(l, currentYear) && (!l.polityId || !hiddenPolityIds.includes(l.polityId)),
      );
      renderLandmarks(activeLandmarks, (id) => polities.find(p => p.id === id), animate);
    }
  }, [currentYear, territories, polities, landmarks, sidebarTab, alignMode, hiddenPolityIds]);

  const projectLoadCount = useStore(s => s.projectLoadCount);
  useEffect(() => {
    if (!mapInstanceRef.current || projectLoadCount === 0) return;
    const meta = useStore.getState().project.meta;
    mapInstanceRef.current.setView(meta.defaultView.center, meta.defaultView.zoom);
  }, [projectLoadCount]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || sidebarTab !== 'territories') return;
    territoryMode.activate(map);
    return () => territoryMode.deactivate();
  }, [sidebarTab]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || sidebarTab !== 'images') return;
    alignmentMode.activate(map);
    return () => alignmentMode.deactivate();
  }, [sidebarTab]);

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (sidebarTab === 'territories') {
      alignmentMode.hideAllOverlays();
      return () => alignmentMode.showVisibleOverlays();
    }
  }, [sidebarTab]);

  const mode = useStore(s => s.mode);
  useEffect(() => {
    setTimeout(() => mapInstanceRef.current?.invalidateSize(), 250);
  }, [sidebarTab, mode]);

  const gcpPairs = useStore(s => s.gcpPairs);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const mapEl = mapRef.current;
    if (!map || !mapEl || alignMode !== 'gcp') return;

    if (!originalParentRef.current) {
      originalParentRef.current = mapEl.parentElement;
    }
    const target = document.getElementById('gcp-map-container');
    if (target && mapEl.parentElement !== target) {
      target.appendChild(mapEl);
      mapEl.style.position = 'absolute';
      mapEl.style.inset = '0';
      mapEl.style.flex = '';
      setTimeout(() => map.invalidateSize(), 50);
    }

    alignmentMode.hideAllOverlays();

    const onClick = (e: L.LeafletMouseEvent) => {
      const state = useStore.getState();
      if (!state.gcpPendingImagePoint) return;
      state.addGCPMapPoint([e.latlng.lat, e.latlng.lng]);
    };

    map.on('click', onClick);

    return () => {
      map.off('click', onClick);
      clearGCPMapMarkers(map);
      alignmentMode.showVisibleOverlays();

      const el = mapRef.current;
      if (el && originalParentRef.current && el.parentElement !== originalParentRef.current) {
        originalParentRef.current.appendChild(el);
        el.style.position = '';
        el.style.inset = '';
        el.style.flex = '1';
        originalParentRef.current = null;
        setTimeout(() => map.invalidateSize(), 50);
      }
    };
  }, [alignMode]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || alignMode !== 'gcp') return;
    renderGCPMapMarkers(map);
  }, [gcpPairs, alignMode]);

  return <div ref={mapRef} className="flex-1 z-[1]" />;
}
