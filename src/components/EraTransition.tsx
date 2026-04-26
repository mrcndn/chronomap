import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { isActiveAtYear, formatYear } from '../utils/time';
import type { Era } from '../state/schema';

export function EraTransition() {
  const currentYear = useStore(s => s.currentYear);
  const eras = useStore(s => s.project.eras);

  const prevEraId = useRef<string | undefined>(undefined);
  const mounted = useRef(false);
  const debounceRef = useRef<number | undefined>(undefined);
  const hideRef = useRef<number | undefined>(undefined);
  const keyRef = useRef(0);

  const [display, setDisplay] = useState<{
    era: Era;
    key: number;
  } | null>(null);

  useEffect(() => {
    const era = eras.find(e => isActiveAtYear(e, currentYear));
    if (!era) {
      prevEraId.current = undefined;
      return;
    }
    if (era.id === prevEraId.current) return;
    prevEraId.current = era.id;

    if (!mounted.current) {
      mounted.current = true;
      return;
    }

    clearTimeout(debounceRef.current);
    clearTimeout(hideRef.current);

    const snap = era;
    debounceRef.current = window.setTimeout(() => {
      keyRef.current++;
      setDisplay({ era: snap, key: keyRef.current });
      hideRef.current = window.setTimeout(() => setDisplay(null), 2500);
    }, 150);
  }, [currentYear, eras]);

  useEffect(
    () => () => {
      clearTimeout(debounceRef.current);
      clearTimeout(hideRef.current);
    },
    [],
  );

  if (!display) return null;

  return (
    <div className="era-transition-anchor">
      <div key={display.key} className="era-transition-card">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ background: display.era.color }}
        />
        <div>
          <div className="text-[15px] font-bold text-foreground leading-tight">
            {display.era.name}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {formatYear(display.era.yearStart)} – {formatYear(display.era.yearEnd)}
          </div>
        </div>
      </div>
    </div>
  );
}
