import { useState, useRef, useEffect } from 'react';
import { useStore } from '../state/store';
import { formatYear } from '../utils/time';
import { isActiveAtYear } from '../utils/time';
import { Play, Pause, SkipBack, SkipForward } from 'lucide-react';

const SPEEDS = [1, 2, 4] as const;

export function TimeSlider() {
  const currentYear = useStore(s => s.currentYear);
  const meta = useStore(s => s.project.meta);
  const eras = useStore(s => s.project.eras);
  const setYear = useStore(s => s.setYear);

  const activeEra = eras.find(e => isActiveAtYear(e, currentYear));
  const range = meta.yearMax - meta.yearMin;

  const [editing, setEditing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const intervalRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  useEffect(() => {
    if (!isPlaying || range <= 0) {
      clearInterval(intervalRef.current);
      return;
    }

    const step = Math.max(1, Math.round((range * speed) / 600));
    intervalRef.current = window.setInterval(() => {
      const cur = useStore.getState().currentYear;
      const next = cur + step;
      if (next >= meta.yearMax) {
        setYear(meta.yearMax);
        setIsPlaying(false);
      } else {
        setYear(next);
      }
    }, 50);

    return () => clearInterval(intervalRef.current);
  }, [isPlaying, speed, range, meta.yearMax, setYear]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
        e.preventDefault();
        setIsPlaying(p => !p);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const commitYear = (val: string) => {
    const n = parseInt(val, 10);
    if (!isNaN(n)) {
      setYear(Math.max(meta.yearMin, Math.min(meta.yearMax, n)));
    }
    setEditing(false);
  };

  const cycleSpeed = () => {
    setSpeed(s => {
      const i = SPEEDS.indexOf(s);
      return SPEEDS[(i + 1) % SPEEDS.length];
    });
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsPlaying(false);
    setYear(parseInt(e.target.value, 10));
  };

  const handlePlay = () => {
    if (!isPlaying && currentYear >= meta.yearMax) setYear(meta.yearMin);
    setIsPlaying(p => !p);
  };

  return (
    <div className="h-14 bg-surface border-t border-border flex items-center gap-4 px-4 shrink-0 z-[1000]">
      {/* Play controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          onClick={() => { setIsPlaying(false); setYear(meta.yearMin); }}
          className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
          title="Go to start"
        >
          <SkipBack size={14} />
        </button>
        <button
          onClick={handlePlay}
          className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button
          onClick={() => { setIsPlaying(false); setYear(meta.yearMax); }}
          className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer"
          title="Go to end"
        >
          <SkipForward size={14} />
        </button>
        <button
          onClick={cycleSpeed}
          className="w-7 h-7 flex items-center justify-center rounded text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer tabular-nums"
          title="Playback speed"
        >
          {speed}x
        </button>
      </div>

      {/* Year + era label */}
      <div className="shrink-0 w-[120px]">
        {editing ? (
          <input
            ref={inputRef}
            type="number"
            defaultValue={currentYear}
            onBlur={e => commitYear(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') commitYear(e.currentTarget.value);
              if (e.key === 'Escape') setEditing(false);
            }}
            className="w-[90px] text-center text-lg font-bold tracking-wide bg-background border border-accent rounded-md px-2 py-0.5 text-foreground outline-none"
          />
        ) : (
          <div
            onClick={() => setEditing(true)}
            className="cursor-pointer hover:text-accent transition-colors"
            title="Click to type a year"
          >
            <div className="text-lg font-bold tracking-wide leading-tight">{formatYear(currentYear)}</div>
            {activeEra && (
              <div className="text-[11px] font-semibold leading-tight truncate" style={{ color: activeEra.color }}>
                {activeEra.name}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Era bars + slider */}
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
        <div className="relative h-2.5">
          {range > 0 && eras.map(era => {
            const left = ((era.yearStart - meta.yearMin) / range) * 100;
            const width = Math.max(((era.yearEnd - era.yearStart) / range) * 100, 0.5);
            return (
              <div
                key={era.id}
                className="absolute h-2.5 rounded-[2px] opacity-75 cursor-pointer transition-all hover:opacity-100 group"
                style={{ left: `${left}%`, width: `${width}%`, backgroundColor: era.color }}
                onClick={() => { setIsPlaying(false); setYear(era.yearStart); }}
              >
                <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 bg-background text-foreground px-3 py-2 rounded-md text-xs whitespace-nowrap border border-border shadow-lg pointer-events-none mb-1.5 z-10">
                  <strong>{era.name}</strong><br />
                  {formatYear(era.yearStart)} – {formatYear(era.yearEnd)}
                </div>
              </div>
            );
          })}
        </div>

        <input
          type="range"
          className="timeline-slider"
          min={meta.yearMin}
          max={meta.yearMax}
          step={1}
          value={currentYear}
          onChange={handleSliderChange}
        />
      </div>
    </div>
  );
}
