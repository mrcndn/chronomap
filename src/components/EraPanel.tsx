import { useState } from 'react';
import { useStore } from '../state/store';
import type { Era } from '../state/schema';
import { formatYear } from '../utils/time';
import { confirmDialog } from './ConfirmDialog';
import { Pencil, X } from 'lucide-react';
import { PanelHeader, FormField } from './PolityPanel';

const COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#9b59b6', '#e67e22', '#1abc9c', '#f1c40f', '#34495e'];

export function EraPanel() {
  const eras = useStore(s => s.project.eras);
  const meta = useStore(s => s.project.meta);
  const addEra = useStore(s => s.addEra);
  const setYear = useStore(s => s.setYear);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    const era = addEra({
      name: 'New Era',
      yearStart: meta.defaultYear,
      yearEnd: meta.defaultYear + 50,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      description: '',
    });
    setEditingId(era.id);
  };

  return (
    <>
      <PanelHeader title="Eras" onAdd={handleAdd} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {eras.map(era => editingId === era.id
          ? <EraEditCard key={era.id} era={era} onDone={() => setEditingId(null)} />
          : <EraViewCard key={era.id} era={era} onEdit={() => setEditingId(era.id)} onNavigate={() => setYear(era.yearStart)} />,
        )}
      </div>
    </>
  );
}

function EraViewCard({ era, onEdit, onNavigate }: { era: Era; onEdit: () => void; onNavigate: () => void }) {
  const deleteEra = useStore(s => s.deleteEra);
  const territoryCount = useStore(s => s.project.territories.filter(t =>
    t.yearStart <= era.yearEnd && t.yearEnd >= era.yearStart,
  ).length);

  return (
    <div
      className="bg-surface-raised border border-border rounded-lg px-3 py-2.5 hover:shadow-lg hover:border-[#454b5e] transition-all cursor-pointer"
      onClick={onNavigate}
    >
      <div className="flex items-center gap-2">
        <span className="w-1 h-8 rounded-sm shrink-0" style={{ background: era.color }} />
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="text-sm font-semibold truncate">{era.name}</span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{formatYear(era.yearStart)} – {formatYear(era.yearEnd)}</span>
            {territoryCount > 0 && (
              <span className="text-[10px] text-muted-foreground bg-white/[0.06] px-1.5 py-0.5 rounded-full">
                {territoryCount}t
              </span>
            )}
          </div>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onEdit(); }} className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer">
          <Pencil size={13} />
        </button>
        <button
          onClick={async (e) => {
            e.stopPropagation();
            const msg = territoryCount > 0
              ? `Delete era "${era.name}"? It has ${territoryCount} territor${territoryCount === 1 ? 'y' : 'ies'} in its time range.`
              : `Delete era "${era.name}"?`;
            const ok = await confirmDialog({
              title: 'Delete Era',
              message: msg,
              confirmLabel: 'Delete',
              variant: 'danger',
            });
            if (ok) deleteEra(era.id);
          }}
          className="p-1 rounded text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>
      {era.description && (
        <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed ml-3">{era.description}</p>
      )}
    </div>
  );
}

function EraEditCard({ era, onDone }: { era: Era; onDone: () => void }) {
  const updateEra = useStore(s => s.updateEra);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    updateEra(era.id, {
      name: fd.get('name') as string,
      yearStart: parseInt(fd.get('yearStart') as string, 10),
      yearEnd: parseInt(fd.get('yearEnd') as string, 10),
      color: fd.get('color') as string,
      description: fd.get('description') as string,
    });
    onDone();
  };

  return (
    <div className="bg-background border border-accent rounded-lg p-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <FormField label="Name">
          <input type="text" name="name" defaultValue={era.name} required className="form-input" />
        </FormField>
        <div className="flex gap-2">
          <FormField label="Start Year">
            <input type="number" name="yearStart" defaultValue={era.yearStart} required className="form-input" />
          </FormField>
          <FormField label="End Year">
            <input type="number" name="yearEnd" defaultValue={era.yearEnd} required className="form-input" />
          </FormField>
        </div>
        <FormField label="Color">
          <input type="color" name="color" defaultValue={era.color} className="w-full h-8 border border-border rounded-[5px] bg-background cursor-pointer p-0.5" />
        </FormField>
        <FormField label="Description">
          <textarea name="description" rows={2} defaultValue={era.description} className="form-input resize-none" />
        </FormField>
        <div className="flex gap-1.5 justify-end mt-1">
          <button type="submit" className="px-3 py-1.5 bg-accent text-background border border-accent rounded-[5px] text-xs font-semibold hover:bg-accent-hover transition-colors cursor-pointer">
            Save
          </button>
          <button type="button" onClick={onDone} className="px-3 py-1.5 text-muted-foreground rounded-[5px] text-xs hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
