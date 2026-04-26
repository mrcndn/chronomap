import { useEffect, useState, useRef } from 'react';
import { useStore } from '../state/store';
import { cn } from '../lib/utils';
import { formatYear } from '../utils/time';
import { confirmDialog } from './ConfirmDialog';
import * as territoryMode from '../map/territory';
import * as alignmentMode from '../map/alignment';
import { smoothGeometry } from '../utils/geo';
import { Plus, Pencil, Trash2, Copy, Undo2, Redo2, Check, Image as ImageIcon, Scissors, Spline } from 'lucide-react';

export function TerritoryPanel() {
  const territories = useStore(s => s.project.territories);
  const polities = useStore(s => s.project.polities);
  const eras = useStore(s => s.project.eras);
  const images = useStore(s => s.project.referenceImages);
  const selectedId = useStore(s => s.selectedTerritoryId);
  const isDrawing = useStore(s => s.isDrawingTerritory);

  const [filterPolityId, setFilterPolityId] = useState<string>('');
  const [filterEraId, setFilterEraId] = useState<string>('');
  const [showNewForm, setShowNewForm] = useState(false);

  const [refImageId, setRefImageId] = useState<string>('');
  const [refOpacity, setRefOpacity] = useState(50);
  const prevRefImageId = useRef<string>('');

  useEffect(() => {
    const prevId = prevRefImageId.current;
    if (prevId && prevId !== refImageId) {
      alignmentMode.hideOverlayById(prevId);
    }
    if (refImageId) {
      alignmentMode.showOverlayById(refImageId);
      alignmentMode.setOverlayOpacityById(refImageId, refOpacity / 100);
    }
    prevRefImageId.current = refImageId;
  }, [refImageId]);

  useEffect(() => {
    if (refImageId) {
      alignmentMode.setOverlayOpacityById(refImageId, refOpacity / 100);
    }
  }, [refOpacity]);

  useEffect(() => {
    return () => {
      if (prevRefImageId.current) {
        alignmentMode.hideOverlayById(prevRefImageId.current);
      }
    };
  }, []);

  const filtered = territories.filter(t => {
    if (filterPolityId && t.polityId !== filterPolityId) return false;
    if (filterEraId) {
      const era = eras.find(e => e.id === filterEraId);
      if (era && (t.yearStart > era.yearEnd || t.yearEnd < era.yearStart)) return false;
    }
    return true;
  });

  const showRefControls = showNewForm || isDrawing;

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <h3 className="text-[15px] font-bold">Territories</h3>
        <span className="text-[11px] text-muted-foreground">{filtered.length} of {territories.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Filters */}
        <div className="flex gap-2">
          <select
            value={filterPolityId}
            onChange={e => setFilterPolityId(e.target.value)}
            className="form-input flex-1 text-xs"
          >
            <option value="">All Polities</option>
            {polities.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={filterEraId}
            onChange={e => setFilterEraId(e.target.value)}
            className="form-input flex-1 text-xs"
          >
            <option value="">All Eras</option>
            {eras.map(e => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </div>

        {/* New Territory / Drawing */}
        {isDrawing ? (
          <DrawingControls />
        ) : showNewForm ? (
          <NewTerritoryForm onClose={() => setShowNewForm(false)} />
        ) : (
          <button
            onClick={() => setShowNewForm(true)}
            disabled={polities.length === 0 || eras.length === 0}
            className="w-full py-2 rounded-md text-sm font-semibold bg-accent text-background hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus size={15} /> New Territory
          </button>
        )}

        {showRefControls && images.length > 0 && (
          <div className="bg-background border border-border rounded-lg p-3 space-y-2">
            <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
              <span className="flex items-center gap-1"><ImageIcon size={11} /> Reference Image</span>
              <select
                value={refImageId}
                onChange={e => setRefImageId(e.target.value)}
                className="form-input text-xs"
              >
                <option value="">None</option>
                {images.map(img => (
                  <option key={img.id} value={img.id}>{img.name}</option>
                ))}
              </select>
            </label>
            {refImageId && (
              <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
                Opacity: {refOpacity}%
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={refOpacity}
                  onChange={e => setRefOpacity(parseInt(e.target.value))}
                  className="w-full h-1.5 appearance-none bg-border rounded-full accent-accent cursor-pointer"
                />
              </label>
            )}
          </div>
        )}

        {polities.length === 0 && (
          <p className="text-xs text-muted text-center">Add a polity first in the Polities tab.</p>
        )}
        {polities.length > 0 && eras.length === 0 && (
          <p className="text-xs text-muted text-center">Add an era first in the Eras tab.</p>
        )}

        {/* Territory list */}
        <div className="space-y-2">
          {filtered.map(t => {
            const polity = polities.find(p => p.id === t.polityId);
            const era = eras.find(e => t.yearStart <= e.yearEnd && t.yearEnd >= e.yearStart);
            const isSelected = t.id === selectedId;

            return (
              <div
                key={t.id}
                onClick={() => territoryMode.selectTerritory(isSelected ? null : t.id)}
                className={cn(
                  'bg-surface-raised border rounded-lg px-3 py-2.5 cursor-pointer transition-all',
                  isSelected
                    ? 'border-accent shadow-lg'
                    : 'border-border hover:border-[#454b5e] hover:shadow-lg',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: polity?.color ?? '#888' }} />
                  <span className="text-sm font-semibold truncate">{polity?.name ?? 'Unknown'}</span>
                  {era && (
                    <span className="ml-auto text-[10px] text-muted-foreground bg-white/[0.06] px-1.5 py-0.5 rounded shrink-0 truncate max-w-[100px]">
                      {era.name}
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {formatYear(t.yearStart)} – {formatYear(t.yearEnd)}
                </div>

                {isSelected && <SelectedActions />}
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && territories.length > 0 && (
          <p className="text-xs text-muted text-center py-3">No territories match the current filters.</p>
        )}
        {territories.length === 0 && (
          <p className="text-xs text-muted text-center py-3">No territories yet. Create one to get started.</p>
        )}

        {/* Duplicate section */}
        <EraActions />
      </div>
    </>
  );
}

function NewTerritoryForm({ onClose }: { onClose: () => void }) {
  const polities = useStore(s => s.project.polities);
  const eras = useStore(s => s.project.eras);
  const { setActiveBrush, setActiveEditEra } = useStore();

  const [polityId, setPolityId] = useState(polities[0]?.id ?? '');
  const [eraId, setEraId] = useState(eras[0]?.id ?? '');

  const handleStart = () => {
    const era = eras.find(e => e.id === eraId);
    if (!polityId || !era) return;
    setActiveBrush(polityId);
    setActiveEditEra(era);
    territoryMode.startDrawing();
    onClose();
  };

  return (
    <div className="bg-background border border-accent rounded-lg p-4 space-y-3">
      <div className="text-xs font-semibold">New Territory</div>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
        Polity
        <select value={polityId} onChange={e => setPolityId(e.target.value)} className="form-input">
          {polities.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
        Era
        <select value={eraId} onChange={e => setEraId(e.target.value)} className="form-input">
          {eras.map(e => (
            <option key={e.id} value={e.id}>{e.name} ({formatYear(e.yearStart)} – {formatYear(e.yearEnd)})</option>
          ))}
        </select>
      </label>
      <div className="flex gap-1.5 justify-end">
        <button
          onClick={onClose}
          className="px-3 py-1.5 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          onClick={handleStart}
          className="px-3 py-1.5 rounded text-xs font-semibold bg-[#2ecc71] text-white hover:bg-[#27ae60] transition-colors cursor-pointer flex items-center gap-1"
        >
          <Plus size={12} /> Draw on Map
        </button>
      </div>
    </div>
  );
}

function DrawingControls() {
  const [clipping, setClipping] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        territoryMode.undoVertex();
      } else if (
        (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) ||
        (e.key === 'y' && (e.ctrlKey || e.metaKey))
      ) {
        e.preventDefault();
        territoryMode.redoVertex();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  const handleFinishAndClip = async () => {
    setClipping(true);
    territoryMode.setClipToCoastline(true);
    await territoryMode.finishDrawing();
    territoryMode.setClipToCoastline(false);
    setClipping(false);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        onClick={() => territoryMode.finishDrawing()}
        className="w-full py-2 rounded-md text-sm font-semibold bg-[#2ecc71] text-white hover:bg-[#27ae60] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
      >
        <Check size={15} /> Finish Polygon
      </button>
      <button
        onClick={handleFinishAndClip}
        disabled={clipping}
        className="w-full py-2 rounded-md text-sm font-semibold bg-accent text-background hover:bg-accent-hover disabled:opacity-40 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
      >
        <Scissors size={15} /> {clipping ? 'Clipping...' : 'Finish & Clip Coastline'}
      </button>
      <button
        onClick={() => territoryMode.stopDrawing()}
        className="w-full py-1.5 rounded-md text-xs font-medium border border-border text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
      >
        Cancel Drawing
      </button>
      <div className="flex gap-1.5">
        <button
          onClick={() => territoryMode.undoVertex()}
          className="flex-1 py-1.5 rounded-md text-xs font-medium border border-border text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer flex items-center justify-center gap-1"
        >
          <Undo2 size={13} /> Undo
        </button>
        <button
          onClick={() => territoryMode.redoVertex()}
          className="flex-1 py-1.5 rounded-md text-xs font-medium border border-border text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer flex items-center justify-center gap-1"
        >
          <Redo2 size={13} /> Redo
        </button>
      </div>
    </div>
  );
}

function SelectedActions() {
  const isEditing = useStore(s => s.isEditingTerritory);
  const selectedId = useStore(s => s.selectedTerritoryId);
  const territories = useStore(s => s.project.territories);
  const [prevGeometry, setPrevGeometry] = useState<(GeoJSON.Polygon | GeoJSON.MultiPolygon) | null>(null);
  const [clipping, setClipping] = useState(false);

  if (!selectedId) return null;

  const handleClip = async () => {
    const territory = territories.find(t => t.id === selectedId);
    if (!territory) return;
    setClipping(true);
    try {
      const { clipToCoastline } = await import('../map/coastline');
      const clipped = await clipToCoastline(territory.geometry);
      if (clipped) {
        setPrevGeometry(territory.geometry);
        useStore.getState().updateTerritory(selectedId, { geometry: clipped });
      }
    } finally {
      setClipping(false);
    }
  };

  const handleSmooth = () => {
    const territory = territories.find(t => t.id === selectedId);
    if (!territory) return;
    const smoothed = smoothGeometry(territory.geometry);
    setPrevGeometry(territory.geometry);
    useStore.getState().updateTerritory(selectedId, { geometry: smoothed });
  };

  const handleUndo = () => {
    if (!prevGeometry) return;
    useStore.getState().updateTerritory(selectedId, { geometry: prevGeometry });
    setPrevGeometry(null);
  };

  return (
    <div className="flex gap-1.5 flex-wrap mt-2 pt-2 border-t border-border">
      {isEditing ? (
        <>
          <SmallBtn onClick={() => territoryMode.saveEditing()} variant="save">Save</SmallBtn>
          <SmallBtn onClick={() => { territoryMode.stopEditing(); territoryMode.selectTerritory(selectedId); }}>Cancel</SmallBtn>
        </>
      ) : (
        <>
          <SmallBtn onClick={() => territoryMode.startEditing()}>
            <Pencil size={12} /> Edit Vertices
          </SmallBtn>
          <SmallBtn onClick={handleSmooth}>
            <Spline size={12} /> Smooth
          </SmallBtn>
          <SmallBtn onClick={handleClip} disabled={clipping}>
            <Scissors size={12} /> {clipping ? 'Clipping...' : 'Clip Coastline'}
          </SmallBtn>
          {prevGeometry && (
            <SmallBtn onClick={handleUndo}>
              <Undo2 size={12} /> Undo
            </SmallBtn>
          )}
          <SmallBtn onClick={async () => {
            const ok = await confirmDialog({
              title: 'Delete Territory',
              message: 'Delete this territory?',
              confirmLabel: 'Delete',
              variant: 'danger',
            });
            if (ok) territoryMode.deleteSelectedTerritory();
          }} variant="danger">
            <Trash2 size={12} /> Delete
          </SmallBtn>
        </>
      )}
    </div>
  );
}

function EraActions() {
  const eras = useStore(s => s.project.eras);
  const territories = useStore(s => s.project.territories);
  const { duplicateTerritoriesForEra, setActiveEditEra } = useStore();

  const [showPicker, setShowPicker] = useState(false);
  const [sourceEraId, setSourceEraId] = useState<string>('');
  const [targetEraId, setTargetEraId] = useState<string>('');

  if (eras.length < 2) return null;

  const handleOpen = () => {
    setSourceEraId(eras[0].id);
    setTargetEraId(eras.length > 1 ? eras[1].id : '');
    setShowPicker(true);
  };

  const handleConfirm = async () => {
    const sourceEra = eras.find(e => e.id === sourceEraId);
    const targetEra = eras.find(e => e.id === targetEraId);
    if (!sourceEra || !targetEra) return;

    const existing = territories.filter(t =>
      t.yearStart <= targetEra.yearEnd && t.yearEnd >= targetEra.yearStart,
    );
    if (existing.length > 0) {
      const ok = await confirmDialog({
        title: 'Duplicate Territories',
        message: `"${targetEra.name}" already has ${existing.length} territories. Duplicate anyway?`,
        confirmLabel: 'Duplicate',
      });
      if (!ok) return;
    }

    duplicateTerritoriesForEra(sourceEra, targetEra.yearStart, targetEra.yearEnd);
    setActiveEditEra(targetEra);
    setShowPicker(false);
  };

  return (
    <div className="mt-2 pt-3 border-t border-border">
      {!showPicker ? (
        <button
          onClick={handleOpen}
          className="w-full py-2 px-3 border border-border rounded-[5px] text-xs text-foreground hover:bg-white/5 hover:border-muted transition-all cursor-pointer flex items-center justify-center gap-1.5"
        >
          <Copy size={13} /> Duplicate Territories Between Eras...
        </button>
      ) : (
        <div className="space-y-3">
          <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
            Source Era
            <select value={sourceEraId} onChange={e => setSourceEraId(e.target.value)} className="form-input">
              {eras.map(era => (
                <option key={era.id} value={era.id}>{era.name} ({formatYear(era.yearStart)} – {formatYear(era.yearEnd)})</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
            Target Era
            <select value={targetEraId} onChange={e => setTargetEraId(e.target.value)} className="form-input">
              {eras.filter(e => e.id !== sourceEraId).map(era => (
                <option key={era.id} value={era.id}>{era.name} ({formatYear(era.yearStart)} – {formatYear(era.yearEnd)})</option>
              ))}
            </select>
          </label>
          <div className="flex gap-1.5 justify-end">
            <button onClick={() => setShowPicker(false)} className="px-3 py-1.5 rounded text-xs text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer">
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!sourceEraId || !targetEraId}
              className="px-3 py-1.5 rounded text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover disabled:opacity-40 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Copy size={12} /> Duplicate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SmallBtn({ children, onClick, variant, disabled }: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: 'save' | 'danger';
  disabled?: boolean;
}) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      disabled={disabled}
      className={cn(
        'px-2.5 py-1 rounded-[5px] text-xs border transition-all cursor-pointer flex items-center gap-1',
        variant === 'save' && 'bg-accent text-background border-accent font-semibold hover:bg-accent-hover',
        variant === 'danger' && 'text-danger border-danger/30 hover:bg-danger/10',
        !variant && 'border-border text-muted-foreground hover:text-foreground hover:bg-white/5',
        disabled && 'opacity-40 cursor-not-allowed',
      )}
    >
      {children}
    </button>
  );
}
