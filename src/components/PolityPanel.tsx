import { useState } from 'react';
import { useStore } from '../state/store';
import type { Polity, PolityType } from '../state/schema';
import { confirmDialog } from './ConfirmDialog';
import { Plus, Pencil, X } from 'lucide-react';

const POLITY_TYPES: PolityType[] = [
  'empire', 'kingdom', 'sultanate', 'republic',
  'duchy', 'principality', 'tribe', 'city-state', 'other',
];

const COLORS = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#2c3e50', '#f39c12'];

export function PolityPanel() {
  const polities = useStore(s => s.project.polities);
  const addPolity = useStore(s => s.addPolity);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    const polity = addPolity({
      name: 'New Polity',
      type: 'kingdom',
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      fillOpacity: 0.35,
      borderOpacity: 0.85,
      description: '',
    });
    setEditingId(polity.id);
  };

  return (
    <>
      <PanelHeader title="Polities" onAdd={handleAdd} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {polities.map(p => editingId === p.id
          ? <PolityEditCard key={p.id} polity={p} onDone={() => setEditingId(null)} />
          : <PolityViewCard key={p.id} polity={p} onEdit={() => setEditingId(p.id)} />,
        )}
      </div>
    </>
  );
}

function PolityViewCard({ polity, onEdit }: { polity: Polity; onEdit: () => void }) {
  const deletePolity = useStore(s => s.deletePolity);
  const territoryCount = useStore(s => s.project.territories.filter(t => t.polityId === polity.id).length);

  return (
    <div className="bg-surface-raised border border-border rounded-lg px-3 py-2.5 hover:shadow-lg hover:border-[#454b5e] transition-all">
      <div className="flex items-center gap-2">
        <span className="w-3.5 h-3.5 rounded-full shrink-0 shadow-[0_0_0_2px_rgba(255,255,255,0.1)]" style={{ background: polity.color }} />
        <span className="text-sm font-semibold truncate">{polity.name}</span>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground bg-white/[0.08] border border-border px-1.5 py-0.5 rounded shrink-0">
          {polity.type}
        </span>
        {territoryCount > 0 && (
          <span className="text-[10px] text-muted-foreground bg-white/[0.06] px-1.5 py-0.5 rounded-full shrink-0">
            {territoryCount}t
          </span>
        )}
        <button onClick={onEdit} className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer">
          <Pencil size={13} />
        </button>
        <button
          onClick={async () => {
            const msg = territoryCount > 0
              ? `Delete "${polity.name}" and its ${territoryCount} territor${territoryCount === 1 ? 'y' : 'ies'}?`
              : `Delete "${polity.name}"?`;
            const ok = await confirmDialog({
              title: 'Delete Polity',
              message: msg,
              confirmLabel: 'Delete',
              variant: 'danger',
            });
            if (ok) deletePolity(polity.id);
          }}
          className="p-1 rounded text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>
      {polity.description && (
        <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{polity.description}</p>
      )}
    </div>
  );
}

function PolityEditCard({ polity, onDone }: { polity: Polity; onDone: () => void }) {
  const updatePolity = useStore(s => s.updatePolity);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    updatePolity(polity.id, {
      name: fd.get('name') as string,
      type: fd.get('type') as PolityType,
      color: fd.get('color') as string,
      fillOpacity: parseFloat(fd.get('fillOpacity') as string),
      borderOpacity: parseFloat(fd.get('borderOpacity') as string),
      description: fd.get('description') as string,
    });
    onDone();
  };

  return (
    <div className="bg-background border border-accent rounded-lg p-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <FormField label="Name">
          <input type="text" name="name" defaultValue={polity.name} required className="form-input" />
        </FormField>
        <FormField label="Type">
          <select name="type" defaultValue={polity.type} className="form-input">
            {POLITY_TYPES.map(tp => <option key={tp} value={tp}>{tp}</option>)}
          </select>
        </FormField>
        <FormField label="Color">
          <input type="color" name="color" defaultValue={polity.color} className="w-full h-8 border border-border rounded-[5px] bg-background cursor-pointer p-0.5" />
        </FormField>
        <FormField label="Fill Opacity">
          <input type="range" name="fillOpacity" min="0" max="1" step="0.05" defaultValue={String(polity.fillOpacity)} className="w-full accent-accent" />
        </FormField>
        <FormField label="Border Opacity">
          <input type="range" name="borderOpacity" min="0" max="1" step="0.05" defaultValue={String(polity.borderOpacity)} className="w-full accent-accent" />
        </FormField>
        <FormField label="Description">
          <textarea name="description" rows={2} defaultValue={polity.description} className="form-input resize-none" />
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

function PanelHeader({ title, onAdd }: { title: string; onAdd: () => void }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
      <h3 className="text-[15px] font-bold">{title}</h3>
      <button onClick={onAdd} className="w-7 h-7 rounded-full bg-accent text-background flex items-center justify-center hover:bg-accent-hover transition-colors cursor-pointer">
        <Plus size={16} />
      </button>
    </div>
  );
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
      {label}
      {children}
    </label>
  );
}

export { PanelHeader, FormField };
