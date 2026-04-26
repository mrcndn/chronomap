import { useState } from 'react';
import { useStore } from '../state/store';
import type { PolityType } from '../state/schema';
import { ArrowRight, ArrowLeft, Check, Plus, X } from 'lucide-react';

const POLITY_TYPES: PolityType[] = [
  'empire', 'kingdom', 'sultanate', 'republic',
  'duchy', 'principality', 'tribe', 'city-state', 'other',
];
const COLORS = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#2c3e50', '#f39c12'];

interface DraftPolity {
  name: string;
  type: PolityType;
  color: string;
}

export function OnboardingWizard() {
  const project = useStore(s => s.project);
  const { updateMeta, addPolity, addEra, setMode } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState(0);

  const [name, setName] = useState('');
  const [yearMin, setYearMin] = useState(0);
  const [yearMax, setYearMax] = useState(2000);
  const [defaultYear, setDefaultYear] = useState(1000);

  const [drafts, setDrafts] = useState<DraftPolity[]>([]);

  const [eraName, setEraName] = useState('');
  const [eraStart, setEraStart] = useState(0);
  const [eraEnd, setEraEnd] = useState(500);
  const [eraColor, setEraColor] = useState('#3498db');

  const showProjectManager = useStore(s => s.showProjectManager);

  const isNew = project.meta.name === 'Untitled Project'
    && project.polities.length === 0
    && project.eras.length === 0
    && project.territories.length === 0;

  if (!isNew || dismissed || showProjectManager) return null;

  const addDraft = () => {
    setDrafts(prev => [...prev, {
      name: '',
      type: 'kingdom',
      color: COLORS[prev.length % COLORS.length],
    }]);
  };

  const updateDraft = (idx: number, patch: Partial<DraftPolity>) => {
    setDrafts(prev => prev.map((d, i) => i === idx ? { ...d, ...patch } : d));
  };

  const removeDraft = (idx: number) => {
    setDrafts(prev => prev.filter((_, i) => i !== idx));
  };

  const finish = () => {
    updateMeta({
      name: name || 'Untitled Project',
      yearMin,
      yearMax,
      defaultYear: Math.max(yearMin, Math.min(yearMax, defaultYear)),
    });

    for (const d of drafts) {
      if (d.name.trim()) {
        addPolity({
          name: d.name.trim(),
          type: d.type,
          color: d.color,
          fillOpacity: 0.35,
          borderOpacity: 0.85,
          description: '',
        });
      }
    }

    if (eraName.trim()) {
      addEra({
        name: eraName.trim(),
        yearStart: eraStart,
        yearEnd: eraEnd,
        color: eraColor,
        description: '',
      });
    }

    setMode('edit');
    setDismissed(true);
  };

  const steps = [
    // Step 0: Project info
    <div key="0" className="space-y-4">
      <p className="text-sm text-muted-foreground">Set up your project's basic info and time range.</p>
      <div className="space-y-3">
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
          Project Name
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Ottoman Empire Rise"
            className="form-input"
            autoFocus
          />
        </label>
        <div className="flex gap-3">
          <label className="flex-1 flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
            Start Year
            <input type="number" value={yearMin} onChange={e => setYearMin(+e.target.value)} className="form-input" />
          </label>
          <label className="flex-1 flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
            End Year
            <input type="number" value={yearMax} onChange={e => setYearMax(+e.target.value)} className="form-input" />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
          Default Year
          <input type="number" value={defaultYear} onChange={e => setDefaultYear(+e.target.value)} className="form-input" />
        </label>
      </div>
    </div>,

    // Step 1: Polities
    <div key="1" className="space-y-3">
      <p className="text-sm text-muted-foreground">Add the states, empires, or entities you'll be mapping. You can skip this and add them later.</p>
      {drafts.map((d, i) => (
        <div key={i} className="flex items-center gap-2 bg-white/[0.03] border border-border rounded-md p-2">
          <input
            type="color"
            value={d.color}
            onChange={e => updateDraft(i, { color: e.target.value })}
            className="w-7 h-7 rounded border border-border cursor-pointer p-0.5 shrink-0"
          />
          <input
            type="text"
            value={d.name}
            onChange={e => updateDraft(i, { name: e.target.value })}
            placeholder="Polity name"
            className="form-input flex-1"
            autoFocus={i === drafts.length - 1}
          />
          <select
            value={d.type}
            onChange={e => updateDraft(i, { type: e.target.value as PolityType })}
            className="form-input w-[100px] shrink-0"
          >
            {POLITY_TYPES.map(tp => <option key={tp} value={tp}>{tp}</option>)}
          </select>
          <button onClick={() => removeDraft(i)} className="p-1 rounded text-muted hover:text-danger transition-colors cursor-pointer shrink-0">
            <X size={14} />
          </button>
        </div>
      ))}
      <button
        onClick={addDraft}
        className="w-full py-2 border border-dashed border-border rounded-md text-xs text-muted-foreground hover:text-foreground hover:border-muted transition-colors cursor-pointer flex items-center justify-center gap-1.5"
      >
        <Plus size={13} /> Add Polity
      </button>
    </div>,

    // Step 2: First era
    <div key="2" className="space-y-3">
      <p className="text-sm text-muted-foreground">Define your first time period. Eras help organize territories by historical periods. You can skip this.</p>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
        Era Name
        <input
          type="text"
          value={eraName}
          onChange={e => setEraName(e.target.value)}
          placeholder="e.g. Early Expansion"
          className="form-input"
          autoFocus
        />
      </label>
      <div className="flex gap-3">
        <label className="flex-1 flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
          Start Year
          <input type="number" value={eraStart} onChange={e => setEraStart(+e.target.value)} className="form-input" />
        </label>
        <label className="flex-1 flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
          End Year
          <input type="number" value={eraEnd} onChange={e => setEraEnd(+e.target.value)} className="form-input" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
        Color
        <input type="color" value={eraColor} onChange={e => setEraColor(e.target.value)} className="w-full h-8 border border-border rounded-[5px] bg-background cursor-pointer p-0.5" />
      </label>
    </div>,
  ];

  const isLast = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-black/60">
      <div className="w-[460px] bg-surface border border-border rounded-xl shadow-2xl flex flex-col">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border shrink-0">
          <img src="/logo/logo.png" alt="" className="w-5 h-5 shrink-0" />
          <div>
            <h2 className="text-base font-bold">New Project</h2>
            <div className="text-[11px] text-muted-foreground">Step {step + 1} of {steps.length}</div>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="ml-auto p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {/* Progress */}
        <div className="flex gap-1 px-5 pt-4">
          {steps.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? 'bg-accent' : 'bg-border'}`} />
          ))}
        </div>

        <div className="px-5 py-4 min-h-[240px]">
          {steps[step]}
        </div>

        <div className="flex items-center justify-between px-5 py-4 border-t border-border shrink-0">
          <button
            onClick={() => setStep(s => s - 1)}
            disabled={step === 0}
            className="flex items-center gap-1 px-3 py-2 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-0 disabled:pointer-events-none"
          >
            <ArrowLeft size={13} /> Back
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => setDismissed(true)}
              className="px-3 py-2 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
            >
              Skip
            </button>
            {isLast ? (
              <button
                onClick={finish}
                className="px-4 py-2 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Check size={13} /> Start Mapping
              </button>
            ) : (
              <button
                onClick={() => setStep(s => s + 1)}
                className="px-4 py-2 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover transition-colors cursor-pointer flex items-center gap-1.5"
              >
                Next <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
