import { useState, useMemo } from 'react';
import { useStore } from '../state/store';
import { formatYear } from '../utils/time';
import { generateId } from '../state/schema';
import type { ChronoMapProject, Polity, Era, Territory, ReferenceImage } from '../state/schema';
import { X, Check, ChevronDown, ChevronRight } from 'lucide-react';

interface TerritoryMapping {
  selected: boolean;
  polityId: string;
  yearStart: number;
  yearEnd: number;
}

export function ImportModal() {
  const source = useStore(s => s.importSource);
  if (!source) return null;
  return <ImportModalInner source={source} />;
}

function ImportModalInner({ source }: { source: ChronoMapProject }) {
  const currentProject = useStore(s => s.project);
  const { setImportSource, mergeImport } = useStore();

  const [selectedPolityIds, setSelectedPolityIds] = useState<Set<string>>(() => new Set(source.polities.map(p => p.id)));
  const [selectedEraIds, setSelectedEraIds] = useState<Set<string>>(() => new Set(source.eras.map(e => e.id)));
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(() => new Set());
  const [territoryMappings, setTerritoryMappings] = useState<Map<string, TerritoryMapping>>(() => {
    const mappings = new Map<string, TerritoryMapping>();
    for (const t of source.territories) {
      mappings.set(t.id, {
        selected: true,
        polityId: t.polityId,
        yearStart: t.yearStart,
        yearEnd: t.yearEnd,
      });
    }
    return mappings;
  });

  const [expandedSections, setExpandedSections] = useState({
    polities: true, eras: true, territories: true, images: false,
  });

  const polityMatch = (sp: Polity) =>
    currentProject.polities.find(p => p.name.toLowerCase().trim() === sp.name.toLowerCase().trim());

  const allPolityOptions = useMemo(() => {
    const opts: { id: string; label: string; group: string; color: string }[] = [];
    for (const p of currentProject.polities) {
      opts.push({ id: `current:${p.id}`, label: p.name, group: 'Current', color: p.color });
    }
    for (const p of source.polities) {
      const match = polityMatch(p);
      if (!match) {
        opts.push({ id: `source:${p.id}`, label: p.name, group: 'From File', color: p.color });
      }
    }
    return opts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, currentProject.polities]);

  const allEraOptions = useMemo(() => {
    const opts: { id: string; label: string; group: string; yearStart: number; yearEnd: number }[] = [];
    for (const e of currentProject.eras) {
      opts.push({ id: `current:${e.id}`, label: e.name, group: 'Current', yearStart: e.yearStart, yearEnd: e.yearEnd });
    }
    for (const e of source.eras) {
      opts.push({ id: `source:${e.id}`, label: e.name, group: 'From File', yearStart: e.yearStart, yearEnd: e.yearEnd });
    }
    return opts;
  }, [source, currentProject.eras]);

  const toggleSection = (key: keyof typeof expandedSections) =>
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));

  const togglePolity = (id: string) =>
    setSelectedPolityIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleEra = (id: string) =>
    setSelectedEraIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleImage = (id: string) =>
    setSelectedImageIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const toggleTerritory = (id: string) =>
    setTerritoryMappings(prev => {
      const next = new Map(prev);
      const cur = next.get(id)!;
      next.set(id, { ...cur, selected: !cur.selected });
      return next;
    });

  const updateTerritoryMapping = (id: string, patch: Partial<TerritoryMapping>) =>
    setTerritoryMappings(prev => {
      const next = new Map(prev);
      const cur = next.get(id)!;
      next.set(id, { ...cur, ...patch });
      return next;
    });

  const setTerritoryEraFromOption = (territoryId: string, optionId: string) => {
    const opt = allEraOptions.find(o => o.id === optionId);
    if (opt) {
      updateTerritoryMapping(territoryId, { yearStart: opt.yearStart, yearEnd: opt.yearEnd });
    }
  };

  const getPolityOptionForTerritory = (t: Territory): string => {
    const sp = source.polities.find(p => p.id === t.polityId);
    if (sp) {
      const match = polityMatch(sp);
      if (match) return `current:${match.id}`;
      return `source:${sp.id}`;
    }
    return `source:${t.polityId}`;
  };

  const getPolityName = (sourcePolityId: string): string => {
    const sp = source.polities.find(p => p.id === sourcePolityId);
    return sp?.name ?? 'Unknown';
  };

  const handleImport = () => {
    const polityIdMap = new Map<string, string>();
    const newPolities: Polity[] = [];

    for (const sp of source.polities) {
      if (!selectedPolityIds.has(sp.id)) continue;
      const match = polityMatch(sp);
      if (match) {
        polityIdMap.set(sp.id, match.id);
      } else {
        const newId = generateId();
        polityIdMap.set(sp.id, newId);
        newPolities.push({ ...sp, id: newId });
      }
    }

    // Also ensure any territory-referenced polities from source that weren't selected get mapped
    for (const [, mapping] of territoryMappings) {
      if (!mapping.selected) continue;
      const optId = mapping.polityId;
      if (optId.startsWith('current:')) continue;
      const srcId = optId.startsWith('source:') ? optId.slice(7) : optId;
      if (polityIdMap.has(srcId)) continue;
      const sp = source.polities.find(p => p.id === srcId);
      if (!sp) continue;
      const match = polityMatch(sp);
      if (match) {
        polityIdMap.set(srcId, match.id);
      } else {
        const newId = generateId();
        polityIdMap.set(srcId, newId);
        newPolities.push({ ...sp, id: newId });
      }
    }

    const newEras: Era[] = [];
    for (const era of source.eras) {
      if (!selectedEraIds.has(era.id)) continue;
      newEras.push({ ...era, id: generateId() });
    }

    const newTerritories: Territory[] = [];
    for (const t of source.territories) {
      const mapping = territoryMappings.get(t.id);
      if (!mapping?.selected) continue;

      let finalPolityId: string;
      const pOpt = mapping.polityId;
      if (pOpt.startsWith('current:')) {
        finalPolityId = pOpt.slice(8);
      } else {
        const srcId = pOpt.startsWith('source:') ? pOpt.slice(7) : pOpt;
        finalPolityId = polityIdMap.get(srcId) ?? srcId;
      }

      newTerritories.push({
        ...t,
        id: generateId(),
        polityId: finalPolityId,
        yearStart: mapping.yearStart,
        yearEnd: mapping.yearEnd,
      });
    }

    const newImages: ReferenceImage[] = [];
    for (const img of source.referenceImages) {
      if (!selectedImageIds.has(img.id)) continue;
      newImages.push({ ...img, id: generateId() });
    }

    mergeImport({ polities: newPolities, eras: newEras, territories: newTerritories, images: newImages });
  };

  const selectedTerritoryCount = [...territoryMappings.values()].filter(m => m.selected).length;
  const totalSelected = selectedPolityIds.size + selectedEraIds.size + selectedTerritoryCount + selectedImageIds.size;

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60"
      onMouseDown={e => { if (e.target === e.currentTarget) setImportSource(null); }}
    >
      <div className="w-[560px] max-h-[85vh] bg-surface border border-border rounded-xl shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-base font-bold">Import from File</h2>
            <div className="text-xs text-muted-foreground mt-0.5">
              Source: <span className="text-foreground font-medium">{source.meta.name}</span>
            </div>
          </div>
          <button
            onClick={() => setImportSource(null)}
            className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {/* Polities */}
          <CollapsibleSection
            label="Polities"
            count={source.polities.length}
            selectedCount={selectedPolityIds.size}
            expanded={expandedSections.polities}
            onToggle={() => toggleSection('polities')}
            onSelectAll={() => setSelectedPolityIds(new Set(source.polities.map(p => p.id)))}
            onSelectNone={() => setSelectedPolityIds(new Set())}
          >
            <div className="space-y-0.5 mt-1.5">
              {source.polities.map(sp => {
                const match = polityMatch(sp);
                return (
                  <label key={sp.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white/[0.03] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedPolityIds.has(sp.id)}
                      onChange={() => togglePolity(sp.id)}
                      className="w-3.5 h-3.5 rounded accent-accent cursor-pointer shrink-0"
                    />
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: sp.color }} />
                    <span className="text-xs truncate">{sp.name}</span>
                    {match && (
                      <span className="ml-auto text-[10px] text-accent shrink-0">→ merge</span>
                    )}
                  </label>
                );
              })}
            </div>
          </CollapsibleSection>

          {/* Eras */}
          <CollapsibleSection
            label="Eras"
            count={source.eras.length}
            selectedCount={selectedEraIds.size}
            expanded={expandedSections.eras}
            onToggle={() => toggleSection('eras')}
            onSelectAll={() => setSelectedEraIds(new Set(source.eras.map(e => e.id)))}
            onSelectNone={() => setSelectedEraIds(new Set())}
          >
            <div className="space-y-0.5 mt-1.5">
              {source.eras.map(era => (
                <label key={era.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white/[0.03] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedEraIds.has(era.id)}
                    onChange={() => toggleEra(era.id)}
                    className="w-3.5 h-3.5 rounded accent-accent cursor-pointer shrink-0"
                  />
                  <span className="w-1 h-4 rounded-sm shrink-0" style={{ background: era.color }} />
                  <span className="text-xs truncate">{era.name}</span>
                  <span className="ml-auto text-[10px] text-muted shrink-0">
                    {formatYear(era.yearStart)} – {formatYear(era.yearEnd)}
                  </span>
                </label>
              ))}
            </div>
          </CollapsibleSection>

          {/* Territories */}
          <CollapsibleSection
            label="Territories"
            count={source.territories.length}
            selectedCount={selectedTerritoryCount}
            expanded={expandedSections.territories}
            onToggle={() => toggleSection('territories')}
            onSelectAll={() => {
              setTerritoryMappings(prev => {
                const next = new Map(prev);
                for (const [k, v] of next) next.set(k, { ...v, selected: true });
                return next;
              });
            }}
            onSelectNone={() => {
              setTerritoryMappings(prev => {
                const next = new Map(prev);
                for (const [k, v] of next) next.set(k, { ...v, selected: false });
                return next;
              });
            }}
          >
            <div className="space-y-1 mt-1.5">
              {source.territories.map(t => {
                const mapping = territoryMappings.get(t.id);
                if (!mapping) return null;
                const currentPolityOpt = getPolityOptionForTerritory(t);

                return (
                  <div key={t.id} className="bg-white/[0.02] border border-border/50 rounded-md px-2.5 py-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mapping.selected}
                        onChange={() => toggleTerritory(t.id)}
                        className="w-3.5 h-3.5 rounded accent-accent cursor-pointer shrink-0"
                      />
                      <span className="text-xs font-medium truncate">
                        {getPolityName(t.polityId)}
                      </span>
                      <span className="text-[10px] text-muted shrink-0">
                        {formatYear(t.yearStart)} – {formatYear(t.yearEnd)}
                      </span>
                    </label>
                    {mapping.selected && (
                      <div className="flex gap-2 mt-2 ml-5.5">
                        <MappingSelect
                          label="Polity"
                          value={mapping.polityId.startsWith('current:') || mapping.polityId.startsWith('source:')
                            ? mapping.polityId
                            : currentPolityOpt}
                          onChange={val => updateTerritoryMapping(t.id, { polityId: val })}
                          options={allPolityOptions}
                          renderOption={o => (
                            <div className="flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: o.color }} />
                              <span className="truncate">{o.label}</span>
                            </div>
                          )}
                        />
                        <MappingSelect
                          label="Era"
                          value=""
                          placeholder={`${formatYear(mapping.yearStart)}–${formatYear(mapping.yearEnd)}`}
                          onChange={val => setTerritoryEraFromOption(t.id, val)}
                          options={allEraOptions.map(e => ({
                            ...e,
                            color: '',
                          }))}
                          renderOption={o => (
                            <div className="flex items-center gap-1.5">
                              <span className="truncate">{o.label}</span>
                              <span className="text-[10px] text-muted ml-auto shrink-0">
                                {formatYear(o.yearStart)}–{formatYear(o.yearEnd)}
                              </span>
                            </div>
                          )}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CollapsibleSection>

          {/* Images */}
          <CollapsibleSection
            label="Reference Images"
            count={source.referenceImages.length}
            selectedCount={selectedImageIds.size}
            expanded={expandedSections.images}
            onToggle={() => toggleSection('images')}
            onSelectAll={() => setSelectedImageIds(new Set(source.referenceImages.map(i => i.id)))}
            onSelectNone={() => setSelectedImageIds(new Set())}
          >
            <div className="space-y-0.5 mt-1.5">
              {source.referenceImages.map(img => (
                <label key={img.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-white/[0.03] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedImageIds.has(img.id)}
                    onChange={() => toggleImage(img.id)}
                    className="w-3.5 h-3.5 rounded accent-accent cursor-pointer shrink-0"
                  />
                  <span className="text-xs truncate">{img.name}</span>
                </label>
              ))}
            </div>
          </CollapsibleSection>
        </div>

        <div className="flex items-center gap-2 justify-between px-5 py-4 border-t border-border shrink-0">
          <span className="text-[11px] text-muted-foreground">{totalSelected} items selected</span>
          <div className="flex gap-2">
            <button
              onClick={() => setImportSource(null)}
              className="px-4 py-2 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={totalSelected === 0}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Check size={13} /> Import {totalSelected > 0 && `(${totalSelected})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CollapsibleSection({ label, count, selectedCount, expanded, onToggle, onSelectAll, onSelectNone, children }: {
  label: string;
  count: number;
  selectedCount: number;
  expanded: boolean;
  onToggle: () => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface-raised border border-border rounded-lg">
      <div className="flex items-center gap-2 px-3 py-2.5 cursor-pointer" onClick={onToggle}>
        {expanded ? <ChevronDown size={14} className="text-muted shrink-0" /> : <ChevronRight size={14} className="text-muted shrink-0" />}
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-[11px] text-muted bg-white/[0.06] px-2 py-0.5 rounded-full">
          {selectedCount}/{count}
        </span>
        {count > 0 && (
          <div className="ml-auto flex gap-1.5" onClick={e => e.stopPropagation()}>
            <button onClick={onSelectAll} className="text-[10px] text-accent hover:underline cursor-pointer">All</button>
            <button onClick={onSelectNone} className="text-[10px] text-muted-foreground hover:underline cursor-pointer">None</button>
          </div>
        )}
      </div>
      {expanded && count > 0 && (
        <div className="px-2 pb-2.5">
          {children}
        </div>
      )}
    </div>
  );
}

function MappingSelect<T extends { id: string; label: string; group: string }>({
  label,
  value,
  placeholder,
  onChange,
  options,
  renderOption,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (id: string) => void;
  options: T[];
  renderOption: (option: T) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.id === value);

  const groups = useMemo(() => {
    const map = new Map<string, T[]>();
    for (const o of options) {
      const arr = map.get(o.group) ?? [];
      arr.push(o);
      map.set(o.group, arr);
    }
    return map;
  }, [options]);

  return (
    <div className="relative flex-1 min-w-0">
      <div className="text-[10px] text-muted-foreground mb-0.5">{label}</div>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-1 px-2 py-1 rounded border border-border bg-background text-xs text-left hover:border-muted transition-colors cursor-pointer"
      >
        <span className="truncate flex-1">
          {selected ? selected.label : (placeholder ?? 'Select...')}
        </span>
        <ChevronDown size={12} className="text-muted shrink-0" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[3001]" onClick={() => setOpen(false)} />
          <div className="absolute z-[3002] left-0 right-0 top-full mt-1 bg-surface border border-border rounded-md shadow-xl max-h-48 overflow-y-auto">
            {[...groups.entries()].map(([group, items]) => (
              <div key={group}>
                <div className="px-2 py-1 text-[10px] text-muted-foreground font-semibold uppercase tracking-wider bg-white/[0.02] sticky top-0">
                  {group}
                </div>
                {items.map(item => (
                  <button
                    key={item.id}
                    onClick={() => { onChange(item.id); setOpen(false); }}
                    className={`w-full text-left px-2 py-1.5 text-xs hover:bg-white/[0.06] cursor-pointer ${item.id === value ? 'bg-accent/10 text-accent' : ''}`}
                  >
                    {renderOption(item)}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
