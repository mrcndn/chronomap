import { useSyncExternalStore } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface DialogState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: 'danger' | 'default';
  resolve: ((value: boolean) => void) | null;
}

const initial: DialogState = {
  open: false,
  title: '',
  message: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  variant: 'default',
  resolve: null,
};

let state = initial;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach(l => l());
}

function getSnapshot() {
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function confirmDialog(opts: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'default';
}): Promise<boolean> {
  return new Promise<boolean>(resolve => {
    state = {
      open: true,
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel ?? 'Confirm',
      cancelLabel: opts.cancelLabel ?? 'Cancel',
      variant: opts.variant ?? 'default',
      resolve,
    };
    emit();
  });
}

function close(result: boolean) {
  state.resolve?.(result);
  state = initial;
  emit();
}

export function ConfirmDialog() {
  const s = useSyncExternalStore(subscribe, getSnapshot);
  if (!s.open) return null;

  const isDanger = s.variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-[4000] flex items-center justify-center bg-black/60"
      onMouseDown={e => { if (e.target === e.currentTarget) close(false); }}
    >
      <div className="w-[380px] bg-surface border border-border rounded-xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            {isDanger && <AlertTriangle size={16} className="text-danger shrink-0" />}
            <h2 className="text-sm font-bold">{s.title}</h2>
          </div>
          <button
            onClick={() => close(false)}
            className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-muted-foreground leading-relaxed">{s.message}</p>
        </div>
        <div className="flex gap-2 justify-end px-5 py-4 border-t border-border">
          <button
            onClick={() => close(false)}
            className="px-4 py-2 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
          >
            {s.cancelLabel}
          </button>
          <button
            onClick={() => close(true)}
            className={`px-4 py-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              isDanger
                ? 'bg-danger text-white border-danger hover:bg-danger/80'
                : 'bg-accent text-background border-accent hover:bg-accent-hover'
            }`}
          >
            {s.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
