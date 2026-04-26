import L from 'leaflet';

function solve8x8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) maxRow = row;
    }
    [M[col], M[maxRow]] = [M[maxRow], M[col]];

    const pivot = M[col][col];
    if (Math.abs(pivot) < 1e-10) return new Array(n).fill(0);

    for (let j = col; j <= n; j++) M[col][j] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) M[row][j] -= factor * M[col][j];
    }
  }

  return M.map(row => row[n]);
}

function computeCSS3D(w: number, h: number, dst: [number, number][]): string {
  const src: [number, number][] = [[0, 0], [w, 0], [w, h], [0, h]];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const [sx, sy] = src[i];
    const [dx, dy] = dst[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dx);
    b.push(dy);
  }

  const h8 = solve8x8(A, b);

  // 3x3 homography as 4x4 CSS matrix3d (column-major arguments):
  // | h0  h1  0  h2 |
  // | h3  h4  0  h5 |
  // |  0   0  1   0 |
  // | h6  h7  0   1 |
  return `matrix3d(${h8[0]},${h8[3]},0,${h8[6]},${h8[1]},${h8[4]},0,${h8[7]},0,0,1,0,${h8[2]},${h8[5]},0,1)`;
}

export class PerspectiveImageOverlay extends L.Layer {
  private _url: string;
  private _corners: L.LatLng[];
  private _opacity: number;
  private _visible: boolean;
  private _img: HTMLImageElement | null = null;
  private _container: HTMLDivElement | null = null;

  constructor(url: string, corners: L.LatLng[], options?: { opacity?: number; visible?: boolean }) {
    super();
    this._url = url;
    this._corners = corners;
    this._opacity = options?.opacity ?? 1;
    this._visible = options?.visible ?? true;
  }

  onAdd(map: L.Map): this {
    this._container = document.createElement('div');
    this._container.style.position = 'absolute';
    this._container.style.left = '0';
    this._container.style.top = '0';
    this._container.style.pointerEvents = 'none';

    this._img = document.createElement('img');
    this._img.onload = () => this._reset();
    this._img.style.position = 'absolute';
    this._img.style.transformOrigin = '0 0';
    this._img.style.maxWidth = 'none';
    this._img.style.maxHeight = 'none';
    this._img.style.opacity = String(this._opacity);
    this._img.style.display = this._visible ? 'block' : 'none';
    this._img.style.pointerEvents = 'none';
    this._img.draggable = false;
    this._img.src = this._url;

    this._container.appendChild(this._img);
    map.getPanes().overlayPane!.appendChild(this._container);

    map.on('viewreset', this._reset, this);
    map.on('zoom', this._reset, this);

    if (this._img.complete && this._img.naturalWidth > 0) {
      this._reset();
    }

    return this;
  }

  onRemove(map: L.Map): this {
    if (this._container) {
      this._container.remove();
      this._container = null;
      this._img = null;
    }
    map.off('viewreset', this._reset, this);
    map.off('zoom', this._reset, this);
    return this;
  }

  setCorners(corners: L.LatLng[]): void {
    this._corners = corners;
    this._reset();
  }

  getCorners(): L.LatLng[] {
    return [...this._corners];
  }

  setOpacity(opacity: number): void {
    this._opacity = opacity;
    if (this._img) this._img.style.opacity = String(opacity);
  }

  setVisible(visible: boolean): void {
    this._visible = visible;
    if (this._img) this._img.style.display = visible ? 'block' : 'none';
  }

  private _reset(): void {
    if (!this._img || !this._map) return;

    const w = this._img.naturalWidth;
    const h = this._img.naturalHeight;
    if (w === 0 || h === 0) return;

    const pixelCorners = this._corners.map(c => this._map!.latLngToLayerPoint(c));

    const origin = pixelCorners[0];

    const dst: [number, number][] = pixelCorners.map(p => [p.x - origin.x, p.y - origin.y]);

    this._img.style.width = `${w}px`;
    this._img.style.height = `${h}px`;
    this._img.style.transform = computeCSS3D(w, h, dst);

    if (this._container) {
      L.DomUtil.setPosition(this._container, origin);
    }
  }
}
