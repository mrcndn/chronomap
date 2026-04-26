import { useEffect } from 'react';
import { useStore } from '../state/store';
import { cn } from '../lib/utils';
import { confirmDialog } from './ConfirmDialog';
import * as alignmentMode from '../map/alignment';
import { Plus, Eye, EyeOff, X, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, ChevronsUp, Crosshair } from 'lucide-react';

export function ImageOverlayPanel() {
  const images = useStore(s => s.project.referenceImages);
  const selectedId = useStore(s => s.selectedImageId);

  useEffect(() => {
    const handleKeyboard = (e: KeyboardEvent) => {
      if (!useStore.getState().selectedImageId) return;
      const step = e.shiftKey ? 0.5 : 0.05;
      switch (e.key) {
        case 'ArrowUp': e.preventDefault(); alignmentMode.nudgeSelected(step, 0); break;
        case 'ArrowDown': e.preventDefault(); alignmentMode.nudgeSelected(-step, 0); break;
        case 'ArrowLeft': e.preventDefault(); alignmentMode.nudgeSelected(0, -step); break;
        case 'ArrowRight': e.preventDefault(); alignmentMode.nudgeSelected(0, step); break;
        case 'Escape': useStore.getState().setSelectedImage(null); break;
      }
    };

    document.addEventListener('keydown', handleKeyboard);
    return () => document.removeEventListener('keydown', handleKeyboard);
  }, []);

  const pickFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        const ok = await confirmDialog({
          title: 'Large Image',
          message: `This image is ${(file.size / 1024 / 1024).toFixed(1)} MB. Large images will increase project file size. Continue?`,
          confirmLabel: 'Continue',
        });
        if (!ok) return;
      }
      await alignmentMode.addImageFromFile(file);
    });
    input.click();
  };

  return (
    <>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <h3 className="text-[15px] font-bold">Reference Images</h3>
        <button onClick={pickFile} className="w-7 h-7 rounded-full bg-accent text-background flex items-center justify-center hover:bg-accent-hover transition-colors cursor-pointer">
          <Plus size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {images.length === 0 && (
          <p className="text-xs text-muted text-center py-3 leading-relaxed">Upload a reference map image to overlay on the map for tracing.</p>
        )}
        {images.map(img => {
          const isSelected = img.id === selectedId;
          return (
            <div key={img.id} className={cn(
              'bg-surface-raised border rounded-lg p-2.5 flex gap-2.5 cursor-pointer transition-all',
              isSelected ? 'border-accent bg-background' : 'border-border hover:border-[#454b5e]',
            )}>
              <div
                className="w-14 h-[42px] rounded shrink-0 bg-cover bg-center border border-border"
                style={{ backgroundImage: `url(${img.src})` }}
                onClick={() => useStore.getState().setSelectedImage(isSelected ? null : img.id)}
              />
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <span className="text-sm font-semibold truncate">{img.name}</span>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-muted uppercase tracking-wider">
                    Opacity: {Math.round(img.opacity * 100)}%
                  </span>
                  <input
                    type="range"
                    min="0" max="100" step="1"
                    value={Math.round(img.opacity * 100)}
                    onChange={e => alignmentMode.setImageOpacity(img.id, parseInt(e.target.value) / 100)}
                    className="w-full h-1.5 appearance-none bg-border rounded-full accent-accent cursor-pointer"
                  />
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => alignmentMode.setImageVisibility(img.id, !img.visible)}
                    className="p-1 rounded text-muted hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer"
                    title={img.visible ? 'Hide' : 'Show'}
                  >
                    {img.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: 'Delete Image',
                        message: `Delete "${img.name}"?`,
                        confirmLabel: 'Delete',
                        variant: 'danger',
                      });
                      if (ok) useStore.getState().deleteReferenceImage(img.id);
                    }}
                    className="p-1 rounded text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {selectedId && (
          <div className="mt-3 pt-3 border-t border-border">
            <button
              onClick={() => useStore.getState().startGCPAlign(selectedId)}
              className="w-full py-2 mb-3 rounded-md text-sm font-semibold bg-accent text-background hover:bg-accent-hover transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Crosshair size={14} /> Pin to Map (Point Matching)
            </button>
            <div className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">Nudge Selected</div>
            <div className="flex flex-col items-center gap-1">
              <button onClick={() => alignmentMode.nudgeSelected(0.5, 0)} className="nudge-btn"><ChevronsUp size={14} /></button>
              <button onClick={() => alignmentMode.nudgeSelected(0.05, 0)} className="nudge-btn"><ArrowUp size={14} /></button>
              <div className="flex gap-1">
                <button onClick={() => alignmentMode.nudgeSelected(0, -0.05)} className="nudge-btn"><ArrowLeft size={14} /></button>
                <button onClick={() => alignmentMode.nudgeSelected(-0.05, 0)} className="nudge-btn"><ArrowDown size={14} /></button>
                <button onClick={() => alignmentMode.nudgeSelected(0, 0.05)} className="nudge-btn"><ArrowRight size={14} /></button>
              </div>
            </div>
            <p className="text-[11px] text-muted text-center mt-2">Arrow keys to nudge. Hold Shift for large steps.</p>
          </div>
        )}
      </div>
    </>
  );
}
