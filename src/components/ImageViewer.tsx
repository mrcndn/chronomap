import { useRef, useEffect, useCallback, useState } from 'react';
import { useStore } from '../state/store';

interface ViewState {
  x: number;
  y: number;
  scale: number;
}

export function ImageViewer() {
  const alignImageId = useStore(s => s.alignImageId);
  const image = useStore(s => s.project.referenceImages.find(r => r.id === s.alignImageId));
  const gcpPairs = useStore(s => s.gcpPairs);
  const pendingPoint = useStore(s => s.gcpPendingImagePoint);
  const addGCPImagePoint = useStore(s => s.addGCPImagePoint);

  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<ViewState>({ x: 0, y: 0, scale: 1 });
  const dragging = useRef<{ startX: number; startY: number; viewX: number; viewY: number } | null>(null);

  useEffect(() => {
    if (!image) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = image.src;
  }, [image?.src]);

  useEffect(() => {
    if (!imgSize || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = rect.width / imgSize.w;
    const scaleY = rect.height / imgSize.h;
    const scale = Math.min(scaleX, scaleY) * 0.9;
    setView({
      x: (rect.width - imgSize.w * scale) / 2,
      y: (rect.height - imgSize.h * scale) / 2,
      scale,
    });
  }, [imgSize, alignImageId]);

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;

    setView(v => {
      const newScale = Math.max(0.05, Math.min(50, v.scale * factor));
      return {
        scale: newScale,
        x: mx - (mx - v.x) * (newScale / v.scale),
        y: my - (my - v.y) * (newScale / v.scale),
      };
    });
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      dragging.current = { startX: e.clientX, startY: e.clientY, viewX: view.x, viewY: view.y };
    }
  }, [view.x, view.y]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return;
    setView(v => ({
      ...v,
      x: dragging.current!.viewX + (e.clientX - dragging.current!.startX),
      y: dragging.current!.viewY + (e.clientY - dragging.current!.startY),
    }));
  }, []);

  const onPointerUp = useCallback(() => {
    dragging.current = null;
  }, []);

  const onClick = useCallback((e: React.MouseEvent) => {
    if (!imgSize || !containerRef.current) return;
    if (e.altKey) return;
    const rect = containerRef.current.getBoundingClientRect();
    const imgX = (e.clientX - rect.left - view.x) / view.scale;
    const imgY = (e.clientY - rect.top - view.y) / view.scale;
    if (imgX < 0 || imgY < 0 || imgX > imgSize.w || imgY > imgSize.h) return;
    addGCPImagePoint([imgX, imgY]);
  }, [view, imgSize, addGCPImagePoint]);

  if (!image || !imgSize) {
    return <div className="flex-1 bg-[#0a0c10] flex items-center justify-center text-muted">Loading...</div>;
  }

  const completedCount = gcpPairs.length;

  return (
    <div
      ref={containerRef}
      className="flex-1 bg-[#0a0c10] overflow-hidden relative select-none"
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={onClick}
      style={{ cursor: pendingPoint ? 'crosshair' : 'crosshair' }}
    >
      <div
        style={{
          position: 'absolute',
          left: view.x,
          top: view.y,
          width: imgSize.w * view.scale,
          height: imgSize.h * view.scale,
          transformOrigin: '0 0',
        }}
      >
        <img
          src={image.src}
          alt={image.name}
          style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', pointerEvents: 'none' }}
          draggable={false}
        />

        {gcpPairs.map((pair, i) => {
          const [px, py] = pair.imagePoint;
          return (
            <div
              key={pair.id}
              className="gcp-marker gcp-marker-image"
              style={{
                left: `${(px / imgSize.w) * 100}%`,
                top: `${(py / imgSize.h) * 100}%`,
              }}
            >
              {i + 1}
            </div>
          );
        })}

        {pendingPoint && (
          <div
            className="gcp-marker gcp-marker-pending"
            style={{
              left: `${(pendingPoint[0] / imgSize.w) * 100}%`,
              top: `${(pendingPoint[1] / imgSize.h) * 100}%`,
            }}
          >
            {completedCount + 1}
          </div>
        )}
      </div>

      <div className="absolute bottom-3 left-3 text-[11px] text-muted bg-black/50 rounded px-2 py-1">
        Click image to place point. Alt+drag to pan. Scroll to zoom.
      </div>
    </div>
  );
}
