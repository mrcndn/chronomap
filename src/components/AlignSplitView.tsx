import { useRef, useCallback, useState, useEffect } from 'react';
import { useStore } from '../state/store';
import { ImageViewer } from './ImageViewer';
import { Undo2, Trash2, X, Check } from 'lucide-react';

export function AlignSplitView() {
  const alignMode = useStore(s => s.alignMode);
  if (alignMode !== 'gcp') return null;
  return <SplitViewInner />;
}

function SplitViewInner() {
  const gcpPairs = useStore(s => s.gcpPairs);
  const pendingPoint = useStore(s => s.gcpPendingImagePoint);
  const alignImageId = useStore(s => s.alignImageId);
  const image = useStore(s => s.project.referenceImages.find(r => r.id === s.alignImageId));
  const { cancelGCPAlign, applyGCPAlign, undoGCPPair, clearGCPPairs } = useStore();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelGCPAlign();
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undoGCPPair();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [cancelGCPAlign, undoGCPPair]);

  const [splitRatio, setSplitRatio] = useState(0.4);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const onDividerPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    isDragging.current = true;
  }, []);

  const onDividerPointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    setSplitRatio(Math.max(0.15, Math.min(0.85, ratio)));
  }, []);

  const onDividerPointerUp = useCallback(() => {
    isDragging.current = false;
  }, []);

  const handleApply = () => {
    if (!image || !alignImageId || gcpPairs.length < 3) return;
    applyGCPAlign();
  };

  const canApply = gcpPairs.length >= 3;
  const canUndo = gcpPairs.length > 0 || !!pendingPoint;

  return (
    <div className="absolute inset-0 z-[2000] flex flex-col bg-background">
      <div className="h-11 flex items-center justify-between px-4 bg-surface border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">Align: {image?.name ?? 'Image'}</span>
          <div className="flex items-center gap-1.5 bg-white/[0.06] rounded-full px-2.5 py-1">
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  i < gcpPairs.length ? 'bg-accent' : 'bg-border'
                }`}
              />
            ))}
            {gcpPairs.length > 3 && Array.from({ length: gcpPairs.length - 3 }, (_, i) => (
              <div key={i + 3} className="w-2.5 h-2.5 rounded-full bg-accent" />
            ))}
            {pendingPoint && <div className="w-2.5 h-2.5 rounded-full bg-accent/40 animate-pulse" />}
            <span className="text-[11px] text-muted-foreground ml-1">
              {gcpPairs.length}/3{gcpPairs.length >= 3 ? ' ✓' : ''}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <AlignBtn onClick={undoGCPPair} disabled={!canUndo} title="Undo last point">
            <Undo2 size={13} /> Undo
          </AlignBtn>
          <AlignBtn onClick={clearGCPPairs} disabled={gcpPairs.length === 0} title="Clear all points">
            <Trash2 size={13} /> Clear
          </AlignBtn>
          <div className="w-px h-5 bg-border mx-1" />
          <AlignBtn onClick={cancelGCPAlign} title="Cancel alignment">
            <X size={13} /> Cancel
          </AlignBtn>
          <button
            onClick={handleApply}
            disabled={!canApply}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-accent text-background border border-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Check size={13} /> Apply
          </button>
        </div>
      </div>

      <div ref={containerRef} className="flex flex-1 min-h-0">
        <div style={{ width: `${splitRatio * 100}%` }} className="flex flex-col min-w-[200px]">
          <div className="h-7 flex items-center justify-center bg-surface-raised border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider font-semibold shrink-0">
            Reference Image
          </div>
          <ImageViewer />
        </div>

        <div
          className="gcp-divider"
          onPointerDown={onDividerPointerDown}
          onPointerMove={onDividerPointerMove}
          onPointerUp={onDividerPointerUp}
        />

        <div style={{ width: `${(1 - splitRatio) * 100}%` }} className="flex flex-col min-w-[200px]">
          <div className="h-7 flex items-center justify-center bg-surface-raised border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider font-semibold shrink-0">
            Map {pendingPoint ? '— Click map to place matching point' : ''}
          </div>
          <div className="flex-1 relative" id="gcp-map-container" />
        </div>
      </div>
    </div>
  );
}

function AlignBtn({ children, onClick, disabled, title }: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs border border-border text-muted-foreground hover:text-foreground hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
    >
      {children}
    </button>
  );
}
