import { useState, useEffect } from 'react';
import { useStore } from '../state/store';
import { X } from 'lucide-react';

const SHORTCUTS = [
  { keys: ['?'], desc: 'Show keyboard shortcuts' },
  { keys: ['Ctrl', 'Shift', 'P'], desc: 'Open Project Manager' },
  { keys: ['Ctrl', 'Z'], desc: 'Undo vertex (while drawing)' },
  { keys: ['Ctrl', 'Shift', 'Z'], desc: 'Redo vertex (while drawing)' },
  { keys: ['Escape'], desc: 'Cancel / close modal' },
  { keys: ['←', '→'], desc: 'Nudge year ±1' },
  { keys: ['Shift', '←', '→'], desc: 'Nudge year ±10' },
];

export function KeyboardShortcuts() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !isInput) {
        setOpen(prev => !prev);
        return;
      }
      if (e.key === 'Escape' && open) { setOpen(false); return; }

      if (e.key === 'P' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
        e.preventDefault();
        const { showProjectManager, setShowProjectManager, activeProjectId } = useStore.getState();
        if (showProjectManager && activeProjectId) {
          setShowProjectManager(false);
        } else {
          setShowProjectManager(true);
        }
        return;
      }

      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !isInput && !e.ctrlKey && !e.metaKey) {
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const step = e.shiftKey ? 10 : 1;
        const { currentYear, project: { meta } } = useStore.getState();
        const next = Math.max(meta.yearMin, Math.min(meta.yearMax, currentYear + delta * step));
        useStore.getState().setYear(next);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[5000] flex items-center justify-center bg-black/60"
      onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}
    >
      <div className="w-[380px] bg-surface border border-border rounded-xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-bold">Keyboard Shortcuts</h2>
          <button
            onClick={() => setOpen(false)}
            className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
        <div className="p-4 space-y-2">
          {SHORTCUTS.map((s, i) => (
            <div key={i} className="flex items-center justify-between py-1.5">
              <span className="text-xs text-muted-foreground">{s.desc}</span>
              <div className="flex gap-1">
                {s.keys.map(k => (
                  <kbd key={k} className="px-2 py-0.5 rounded bg-white/[0.06] border border-border text-[11px] font-mono text-foreground">
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
