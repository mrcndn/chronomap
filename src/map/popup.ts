import L from 'leaflet';
import { formatYear } from '../utils/time';

export function addPopup(l: L.Layer, p: Record<string, any>): void {
  l.bindTooltip(p.polityName, { sticky: true });
  let h = `<div style="font-family:var(--font-sans);min-width:140px">`;
  h += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">`;
  h += `<span style="width:10px;height:10px;border-radius:50%;background:${p.color};display:inline-block"></span>`;
  h += `<strong style="font-size:13px">${p.polityName}</strong></div>`;
  if (p.polityType)
    h += `<div style="font-size:11px;color:#999;text-transform:uppercase;letter-spacing:.5px;margin-bottom:2px">${p.polityType}</div>`;
  h += `<div style="font-size:12px;color:#bbb">${formatYear(p.yearStart)} – ${formatYear(p.yearEnd)}</div>`;
  if (p.notes)
    h += `<div style="font-size:11px;color:#999;margin-top:4px;border-top:1px solid #444;padding-top:4px">${p.notes}</div>`;
  h += `</div>`;
  l.bindPopup(h, { className: 'territory-popup', maxWidth: 260 });
}
