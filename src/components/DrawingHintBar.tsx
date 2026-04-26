import { useStore } from '../state/store';
import * as territoryMode from '../map/territory';
import { Check, X, Undo2, Redo2 } from 'lucide-react';

export function DrawingHintBar() {
  const isDrawing = useStore(s => s.isDrawingTerritory);
  const activeBrushId = useStore(s => s.activeBrushPolityId);
  const polities = useStore(s => s.project.polities);

  if (!isDrawing) return null;

  const polity = polities.find(p => p.id === activeBrushId);

  return (
    <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-[1500] flex items-center gap-2 bg-surface/95 backdrop-blur border border-border rounded-xl shadow-2xl px-4 py-2.5">
      {polity && (
        <div className="flex items-center gap-1.5 pr-3 border-r border-border mr-1">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: polity.color }} />
          <span className="text-xs font-semibold">{polity.name}</span>
        </div>
      )}
      <span className="text-xs text-muted-foreground">Click to add points — close polygon by clicking first point</span>
      <div className="flex items-center gap-1 ml-2">
        <HintBtn onClick={() => territoryMode.undoVertex()} title="Undo (Ctrl+Z)">
          <Undo2 size={13} />
        </HintBtn>
        <HintBtn onClick={() => territoryMode.redoVertex()} title="Redo (Ctrl+Shift+Z)">
          <Redo2 size={13} />
        </HintBtn>
        <div className="w-px h-5 bg-border mx-1" />
        <HintBtn onClick={() => territoryMode.finishDrawing()} title="Finish" variant="success">
          <Check size={13} /> <span className="text-xs">Finish</span>
        </HintBtn>
        <HintBtn onClick={() => territoryMode.stopDrawing()} title="Cancel">
          <X size={13} />
        </HintBtn>
      </div>
    </div>
  );
}

function HintBtn({ children, onClick, title, variant }: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  variant?: 'success';
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
        variant === 'success'
          ? 'bg-[#2ecc71] text-white hover:bg-[#27ae60]'
          : 'text-muted-foreground hover:text-foreground hover:bg-white/10'
      }`}
    >
      {children}
    </button>
  );
}
