import { useState } from 'react';
import { useStore } from '../state/store';
import type { SidebarTab } from '../state/store';
import { PolityPanel } from './PolityPanel';
import { EraPanel } from './EraPanel';
import { TerritoryPanel } from './TerritoryPanel';
import { LandmarkPanel } from './LandmarkPanel';
import { ImageOverlayPanel } from './ImageOverlayPanel';
import {
  Globe, Clock, Layers, MapPin, Image as ImageIcon,
  Eye, EyeOff, ChevronRight,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { isActiveAtYear, formatYear } from '../utils/time';
import type { AppMode } from '../state/store';

function ModeSwitch({ mode, onToggle }: { mode: AppMode; onToggle: () => void }) {
  const isEdit = mode === 'edit';
  return (
    <div className="px-3 py-2.5 border-b border-border shrink-0">
      <button
        onClick={onToggle}
        className="relative flex w-full h-8 rounded-md bg-black/30 border border-border p-0.5 cursor-pointer"
      >
        <span
          className={cn(
            'absolute top-0.5 h-[calc(100%-4px)] w-[calc(50%-2px)] rounded-[5px] transition-all duration-200',
            isEdit ? 'left-[calc(50%)] bg-accent/20 border border-accent/50' : 'left-0.5 bg-white/10 border border-white/10',
          )}
        />
        <span
          className={cn(
            'relative z-10 flex-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide transition-colors',
            !isEdit ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          <Eye size={12} />
          View
        </span>
        <span
          className={cn(
            'relative z-10 flex-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide transition-colors',
            isEdit ? 'text-accent' : 'text-muted-foreground',
          )}
        >
          <Layers size={12} />
          Edit
        </span>
      </button>
    </div>
  );
}

const TABS: { key: NonNullable<SidebarTab>; icon: typeof Globe; label: string }[] = [
  { key: 'polities', icon: Globe, label: 'Polities' },
  { key: 'eras', icon: Clock, label: 'Eras' },
  { key: 'territories', icon: Layers, label: 'Territories' },
  { key: 'landmarks', icon: MapPin, label: 'Landmarks' },
  { key: 'images', icon: ImageIcon, label: 'Images' },
];

export function Sidebar() {
  const mode = useStore(s => s.mode);
  const sidebarTab = useStore(s => s.sidebarTab);
  const setSidebarTab = useStore(s => s.setSidebarTab);
  const setMode = useStore(s => s.setMode);

  if (mode === 'view') return <ViewSidebar />;

  const activeTab = sidebarTab ?? 'polities';

  return (
    <div className="w-[320px] bg-surface border-r border-border flex flex-col shrink-0">
      <ModeSwitch mode="edit" onToggle={() => setMode('view')} />
      <div className="flex shrink-0">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setSidebarTab(tab.key)}
            title={tab.label}
            className={cn(
              'flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold tracking-wide transition-colors cursor-pointer border-b-2',
              activeTab === tab.key
                ? 'text-accent border-accent bg-surface-raised/50'
                : 'text-muted-foreground border-transparent hover:text-foreground hover:bg-white/5',
            )}
          >
            <tab.icon size={14} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>
      <div className="flex-1 flex flex-col min-h-0">
        {activeTab === 'polities' && <PolityPanel />}
        {activeTab === 'eras' && <EraPanel />}
        {activeTab === 'territories' && <TerritoryPanel />}
        {activeTab === 'landmarks' && <LandmarkPanel />}
        {activeTab === 'images' && <ImageOverlayPanel />}
      </div>
    </div>
  );
}

function ViewSidebar() {
  const polities = useStore(s => s.project.polities);
  const territories = useStore(s => s.project.territories);
  const landmarks = useStore(s => s.project.landmarks);
  const eras = useStore(s => s.project.eras);
  const currentYear = useStore(s => s.currentYear);
  const hiddenPolityIds = useStore(s => s.hiddenPolityIds);
  const togglePolityVisibility = useStore(s => s.togglePolityVisibility);
  const setMode = useStore(s => s.setMode);

  const [showInactive, setShowInactive] = useState(false);

  const currentEra = eras.find(e => isActiveAtYear(e, currentYear));

  const activeTerritories = territories.filter(t => isActiveAtYear(t, currentYear));
  const activePolityIds = new Set(activeTerritories.map(t => t.polityId));

  const activePolities = polities.filter(p => activePolityIds.has(p.id));
  const inactivePolities = polities.filter(p => !activePolityIds.has(p.id));

  const activeLandmarks = landmarks.filter(l => isActiveAtYear(l, currentYear));

  const territoryCountFor = (polityId: string) =>
    activeTerritories.filter(t => t.polityId === polityId).length;

  const polityTimeRange = (polityId: string) => {
    const pts = territories.filter(t => t.polityId === polityId);
    if (pts.length === 0) return null;
    const start = Math.min(...pts.map(t => t.yearStart));
    const end = Math.max(...pts.map(t => t.yearEnd));
    return { start, end };
  };

  return (
    <div className="w-[320px] bg-surface border-r border-border flex flex-col shrink-0">
      <ModeSwitch mode="view" onToggle={() => setMode('edit')} />

      {/* Era context */}
      {currentEra && (
        <div className="px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: currentEra.color }} />
            <span className="text-[13px] font-semibold truncate">{currentEra.name}</span>
          </div>
          <span className="text-[11px] text-muted-foreground mt-0.5 block pl-4">
            {formatYear(currentEra.yearStart)} – {formatYear(currentEra.yearEnd)}
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {/* Active polities */}
        <div className="p-4 space-y-2">
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold block mb-1">
            Active · {activePolities.length}
          </span>

          {activePolities.length === 0 && polities.length === 0 && (
            <p className="text-xs text-muted text-center py-3">No polities defined yet.</p>
          )}
          {activePolities.length === 0 && polities.length > 0 && (
            <p className="text-xs text-muted text-center py-2">
              No active territories at {formatYear(currentYear)}.
            </p>
          )}

          {activePolities.map(p => {
            const isHidden = hiddenPolityIds.includes(p.id);
            const count = territoryCountFor(p.id);
            const range = polityTimeRange(p.id);
            return (
              <div
                key={p.id}
                className={cn(
                  'px-3 py-2.5 rounded-lg bg-surface-raised border border-border transition-opacity',
                  isHidden && 'opacity-30',
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_0_2px_rgba(255,255,255,0.1)]"
                    style={{ background: p.color }}
                  />
                  <span className="text-sm font-semibold truncate flex-1">{p.name}</span>
                  <button
                    onClick={() => togglePolityVisibility(p.id)}
                    className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer p-0.5"
                    title={isHidden ? 'Show on map' : 'Hide from map'}
                  >
                    {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-1.5 pl-[22px]">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground bg-white/[0.06] px-1.5 py-0.5 rounded">
                    {p.type}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {count} {count === 1 ? 'territory' : 'territories'}
                  </span>
                </div>
                {range && (
                  <div className="mt-1 pl-[22px]">
                    <span className="text-[10px] text-muted">
                      {formatYear(range.start)} – {formatYear(range.end)}
                    </span>
                  </div>
                )}
                {p.description && (
                  <div className="mt-1 pl-[22px]">
                    <span className="text-[11px] text-muted-foreground truncate block">{p.description}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Inactive polities - collapsible */}
        {inactivePolities.length > 0 && (
          <div className="px-4 pb-4">
            <button
              onClick={() => setShowInactive(!showInactive)}
              className="text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1.5 w-full"
            >
              <ChevronRight size={12} className={cn('transition-transform shrink-0', showInactive && 'rotate-90')} />
              <span>
                {inactivePolities.length} inactive {inactivePolities.length === 1 ? 'polity' : 'polities'}
              </span>
            </button>
            {showInactive && (
              <div className="mt-2 space-y-0.5 pl-1">
                {inactivePolities.map(p => (
                  <div key={p.id} className="flex items-center gap-2 px-2 py-1.5 rounded opacity-50">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                    <span className="text-xs truncate">{p.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Landmarks */}
        {landmarks.length > 0 && (
          <div className="px-4 pb-4 border-t border-border pt-3">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold block mb-2">
              Landmarks · {activeLandmarks.length}
            </span>
            {activeLandmarks.length === 0 ? (
              <p className="text-xs text-muted">No landmarks at {formatYear(currentYear)}.</p>
            ) : (
              <div className="space-y-0.5">
                {activeLandmarks.map(l => {
                  const polity = l.polityId ? polities.find(p => p.id === l.polityId) : undefined;
                  return (
                    <div key={l.id} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-white/[0.03]">
                      <MapPin size={12} className="shrink-0" style={{ color: polity?.color ?? '#666' }} />
                      <span className="text-xs truncate">{l.name}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
