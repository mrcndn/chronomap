import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { FormField } from './PolityPanel';
import { X } from 'lucide-react';

export function ProjectSettingsModal() {
  const show = useStore(s => s.showProjectSettings);
  const meta = useStore(s => s.project.meta);
  const { setShowProjectSettings, updateMeta } = useStore();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!show) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowProjectSettings(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [show, setShowProjectSettings]);

  if (!show) return null;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    updateMeta({
      name: fd.get('name') as string,
      yearMin: parseInt(fd.get('yearMin') as string, 10),
      yearMax: parseInt(fd.get('yearMax') as string, 10),
      defaultYear: parseInt(fd.get('defaultYear') as string, 10),
      defaultView: {
        center: [
          parseFloat(fd.get('lat') as string),
          parseFloat(fd.get('lng') as string),
        ],
        zoom: parseInt(fd.get('zoom') as string, 10),
      },
    });
    setShowProjectSettings(false);
  };

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60"
      onMouseDown={e => { if (e.target === e.currentTarget) setShowProjectSettings(false); }}
    >
      <div className="w-[420px] bg-surface border border-border rounded-xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-base font-bold">Project Settings</h2>
          <button
            onClick={() => setShowProjectSettings(false)}
            className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <form ref={formRef} onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          <FormField label="Project Name">
            <input type="text" name="name" defaultValue={meta.name} required className="form-input" />
          </FormField>

          <div className="flex gap-3">
            <FormField label="Year Min">
              <input type="number" name="yearMin" defaultValue={meta.yearMin} required className="form-input" />
            </FormField>
            <FormField label="Year Max">
              <input type="number" name="yearMax" defaultValue={meta.yearMax} required className="form-input" />
            </FormField>
          </div>

          <FormField label="Default Year">
            <input type="number" name="defaultYear" defaultValue={meta.defaultYear} required className="form-input" />
          </FormField>

          <div className="flex gap-3">
            <FormField label="Center Lat">
              <input type="number" name="lat" step="any" defaultValue={meta.defaultView.center[0]} required className="form-input" />
            </FormField>
            <FormField label="Center Lng">
              <input type="number" name="lng" step="any" defaultValue={meta.defaultView.center[1]} required className="form-input" />
            </FormField>
            <FormField label="Zoom">
              <input type="number" name="zoom" min="1" max="18" defaultValue={meta.defaultView.zoom} required className="form-input" />
            </FormField>
          </div>

          <div className="flex gap-2 justify-end mt-2">
            <button
              type="button"
              onClick={() => setShowProjectSettings(false)}
              className="px-4 py-2 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover transition-colors cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
