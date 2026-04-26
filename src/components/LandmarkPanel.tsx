import { useState } from 'react';
import { useStore } from '../state/store';
import type { Landmark, LandmarkIcon } from '../state/schema';
import { formatYear } from '../utils/time';
import { confirmDialog } from './ConfirmDialog';
import { PanelHeader, FormField } from './PolityPanel';
import { Pencil, X } from 'lucide-react';

const LANDMARK_ICONS: { value: LandmarkIcon; label: string; icon: string }[] = [
  { value: 'city', label: 'City', icon: '🏘️' },
  { value: 'capital', label: 'Capital', icon: '🏛️' },
  { value: 'fort', label: 'Fort', icon: '🏰' },
  { value: 'port', label: 'Port', icon: '⚓' },
  { value: 'monastery', label: 'Monastery', icon: '⛪' },
  { value: 'battle', label: 'Battle', icon: '⚔️' },
];

export function LandmarkPanel() {
  const landmarks = useStore(s => s.project.landmarks);
  const polities = useStore(s => s.project.polities);
  const addLandmark = useStore(s => s.addLandmark);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    const landmark = addLandmark({
      name: 'New Landmark',
      coords: [40, 30],
      yearStart: useStore.getState().currentYear,
      yearEnd: null,
      polityId: null,
      icon: 'city',
      description: '',
    });
    setEditingId(landmark.id);
  };

  return (
    <>
      <PanelHeader title="Landmarks" onAdd={handleAdd} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {landmarks.length === 0 && (
          <p className="text-xs text-muted text-center py-3 leading-relaxed">
            Add cities, forts, ports, and other landmarks to the map.
          </p>
        )}
        {landmarks.map(lm =>
          editingId === lm.id
            ? <LandmarkEditCard key={lm.id} landmark={lm} onDone={() => setEditingId(null)} />
            : <LandmarkViewCard key={lm.id} landmark={lm} polityName={polities.find(p => p.id === lm.polityId)?.name} onEdit={() => setEditingId(lm.id)} />,
        )}
      </div>
    </>
  );
}

function LandmarkViewCard({ landmark, polityName, onEdit }: {
  landmark: Landmark;
  polityName?: string;
  onEdit: () => void;
}) {
  const deleteLandmark = useStore(s => s.deleteLandmark);
  const iconInfo = LANDMARK_ICONS.find(i => i.value === landmark.icon);

  return (
    <div className="bg-surface-raised border border-border rounded-lg px-3 py-2.5 hover:shadow-lg hover:border-[#454b5e] transition-all">
      <div className="flex items-center gap-2">
        <span className="text-base shrink-0">{iconInfo?.icon ?? '📍'}</span>
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="text-sm font-semibold truncate">{landmark.name}</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">
              {formatYear(landmark.yearStart)}{landmark.yearEnd !== null ? ` – ${formatYear(landmark.yearEnd)}` : ' –'}
            </span>
            {polityName && (
              <span className="text-[10px] text-muted-foreground bg-white/[0.06] px-1.5 py-0.5 rounded">
                {polityName}
              </span>
            )}
          </div>
        </div>
        <button onClick={onEdit} className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer">
          <Pencil size={13} />
        </button>
        <button
          onClick={async () => {
            const ok = await confirmDialog({
              title: 'Delete Landmark',
              message: `Delete "${landmark.name}"?`,
              confirmLabel: 'Delete',
              variant: 'danger',
            });
            if (ok) deleteLandmark(landmark.id);
          }}
          className="p-1 rounded text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}

function LandmarkEditCard({ landmark, onDone }: { landmark: Landmark; onDone: () => void }) {
  const updateLandmark = useStore(s => s.updateLandmark);
  const polities = useStore(s => s.project.polities);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const yearEndStr = fd.get('yearEnd') as string;
    updateLandmark(landmark.id, {
      name: fd.get('name') as string,
      coords: [parseFloat(fd.get('lat') as string), parseFloat(fd.get('lng') as string)],
      yearStart: parseInt(fd.get('yearStart') as string, 10),
      yearEnd: yearEndStr ? parseInt(yearEndStr, 10) : null,
      polityId: (fd.get('polityId') as string) || null,
      icon: fd.get('icon') as LandmarkIcon,
      description: fd.get('description') as string,
    });
    onDone();
  };

  return (
    <div className="bg-background border border-accent rounded-lg p-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
        <FormField label="Name">
          <input type="text" name="name" defaultValue={landmark.name} required className="form-input" />
        </FormField>
        <FormField label="Icon">
          <select name="icon" defaultValue={landmark.icon} className="form-input">
            {LANDMARK_ICONS.map(i => (
              <option key={i.value} value={i.value}>{i.icon} {i.label}</option>
            ))}
          </select>
        </FormField>
        <div className="flex gap-2">
          <FormField label="Latitude">
            <input type="number" name="lat" step="any" defaultValue={landmark.coords[0]} required className="form-input" />
          </FormField>
          <FormField label="Longitude">
            <input type="number" name="lng" step="any" defaultValue={landmark.coords[1]} required className="form-input" />
          </FormField>
        </div>
        <div className="flex gap-2">
          <FormField label="Start Year">
            <input type="number" name="yearStart" defaultValue={landmark.yearStart} required className="form-input" />
          </FormField>
          <FormField label="End Year">
            <input type="number" name="yearEnd" defaultValue={landmark.yearEnd ?? ''} placeholder="Ongoing" className="form-input" />
          </FormField>
        </div>
        <FormField label="Polity">
          <select name="polityId" defaultValue={landmark.polityId ?? ''} className="form-input">
            <option value="">None</option>
            {polities.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </FormField>
        <FormField label="Description">
          <textarea name="description" rows={2} defaultValue={landmark.description} className="form-input resize-none" />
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
