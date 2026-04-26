import L from 'leaflet';

const GRID = 24;

function solveTPS(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const aug = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(aug[row][col]);
      if (val > maxVal) { maxVal = val; maxRow = row; }
    }
    if (maxRow !== col) [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
    const pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-12) continue;
    for (let row = col + 1; row < n; row++) {
      const f = aug[row][col] / pivot;
      for (let j = col; j <= n; j++) aug[row][j] -= f * aug[col][j];
    }
  }

  const sol = new Array(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = aug[row][n];
    for (let j = row + 1; j < n; j++) sum -= aug[row][j] * sol[j];
    const d = aug[row][row];
    sol[row] = Math.abs(d) > 1e-12 ? sum / d : 0;
  }
  return sol;
}

function tpsU(r: number): number {
  return r > 0 ? r * r * Math.log(r) : 0;
}

function dist(a: [number, number], b: [number, number]): number {
  const dx = a[0] - b[0], dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

class ThinPlateSpline {
  private weights: number[];
  private affine: [number, number, number];
  private pts: [number, number][];

  constructor(source: [number, number][], target: number[]) {
    const n = source.length;
    this.pts = source;
    const size = n + 3;
    const M: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));
    const b = new Array(size).fill(0);

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i !== j) M[i][j] = tpsU(dist(source[i], source[j]));
      }
      M[i][n] = 1;
      M[i][n + 1] = source[i][0];
      M[i][n + 2] = source[i][1];
      M[n][i] = 1;
      M[n + 1][i] = source[i][0];
      M[n + 2][i] = source[i][1];
      b[i] = target[i];
    }

    const sol = solveTPS(M, b);
    this.weights = sol.slice(0, n);
    this.affine = [sol[n], sol[n + 1], sol[n + 2]];
  }

  evaluate(x: number, y: number): number {
    let v = this.affine[0] + this.affine[1] * x + this.affine[2] * y;
    for (let i = 0; i < this.pts.length; i++) {
      v += this.weights[i] * tpsU(dist([x, y], this.pts[i]));
    }
    return v;
  }
}

function solveAffineTriangle(
  sx0: number, sy0: number, sx1: number, sy1: number, sx2: number, sy2: number,
  dx0: number, dy0: number, dx1: number, dy1: number, dx2: number, dy2: number,
): [number, number, number, number, number, number] {
  const det = (sx0 - sx2) * (sy1 - sy2) - (sx1 - sx2) * (sy0 - sy2);
  if (Math.abs(det) < 1e-10) return [1, 0, 0, 1, 0, 0];

  const a = ((dx0 - dx2) * (sy1 - sy2) - (dx1 - dx2) * (sy0 - sy2)) / det;
  const b = ((sx0 - sx2) * (dx1 - dx2) - (sx1 - sx2) * (dx0 - dx2)) / det;
  const c = dx0 - a * sx0 - b * sy0;
  const d = ((dy0 - dy2) * (sy1 - sy2) - (dy1 - dy2) * (sy0 - sy2)) / det;
  const e = ((sx0 - sx2) * (dy1 - dy2) - (sx1 - sx2) * (dy0 - dy2)) / det;
  const f = dy0 - d * sx0 - e * sy0;

  return [a, d, b, e, c, f];
}

export interface WarpGCP {
  imagePoint: [number, number];
  mapPoint: [number, number];
}

export class WarpedImageOverlay extends L.Layer {
  private _gcps: WarpGCP[];
  private _url: string;
  private _opacity: number;
  private _visible: boolean;
  private _img: HTMLImageElement | null = null;
  private _canvas: HTMLCanvasElement | null = null;
  private _container: HTMLDivElement | null = null;
  private _tpsLat: ThinPlateSpline | null = null;
  private _tpsLng: ThinPlateSpline | null = null;
  private _gridLat: number[][] | null = null;
  private _gridLng: number[][] | null = null;

  constructor(url: string, gcps: WarpGCP[], options?: { opacity?: number; visible?: boolean }) {
    super();
    this._url = url;
    this._gcps = gcps;
    this._opacity = options?.opacity ?? 1;
    this._visible = options?.visible ?? true;
    this._buildTPS();
  }

  private _buildTPS(): void {
    if (this._gcps.length < 3) { this._tpsLat = null; this._tpsLng = null; return; }
    const src = this._gcps.map(p => p.imagePoint);
    this._tpsLat = new ThinPlateSpline(src, this._gcps.map(p => p.mapPoint[0]));
    this._tpsLng = new ThinPlateSpline(src, this._gcps.map(p => p.mapPoint[1]));
    this._buildGrid();
  }

  private _buildGrid(): void {
    if (!this._tpsLat || !this._tpsLng || !this._img) return;
    const w = this._img.naturalWidth;
    const h = this._img.naturalHeight;
    if (w === 0 || h === 0) return;

    const rows = GRID + 1;
    const cols = GRID + 1;
    this._gridLat = [];
    this._gridLng = [];

    for (let j = 0; j < rows; j++) {
      const latRow: number[] = [];
      const lngRow: number[] = [];
      const iy = (j / GRID) * h;
      for (let i = 0; i < cols; i++) {
        const ix = (i / GRID) * w;
        latRow.push(this._tpsLat!.evaluate(ix, iy));
        lngRow.push(this._tpsLng!.evaluate(ix, iy));
      }
      this._gridLat.push(latRow);
      this._gridLng.push(lngRow);
    }
  }

  onAdd(map: L.Map): this {
    this._container = document.createElement('div');
    this._container.style.position = 'absolute';
    this._container.style.left = '0';
    this._container.style.top = '0';
    this._container.style.pointerEvents = 'none';

    this._canvas = document.createElement('canvas');
    this._canvas.style.position = 'absolute';
    this._canvas.style.opacity = String(this._opacity);
    this._canvas.style.display = this._visible ? 'block' : 'none';
    this._canvas.style.pointerEvents = 'none';

    this._container.appendChild(this._canvas);
    map.getPanes().overlayPane!.appendChild(this._container);

    this._img = document.createElement('img');
    this._img.onload = () => {
      this._buildGrid();
      this._render();
    };
    this._img.style.display = 'none';
    this._img.src = this._url;

    map.on('viewreset', this._render, this);
    map.on('zoom', this._render, this);
    map.on('moveend', this._render, this);

    if (this._img.complete && this._img.naturalWidth > 0) {
      this._buildGrid();
      this._render();
    }

    return this;
  }

  onRemove(map: L.Map): this {
    if (this._container) { this._container.remove(); this._container = null; this._canvas = null; }
    this._img = null;
    map.off('viewreset', this._render, this);
    map.off('zoom', this._render, this);
    map.off('moveend', this._render, this);
    return this;
  }

  setGCPs(gcps: WarpGCP[]): void {
    this._gcps = gcps;
    this._buildTPS();
    this._render();
  }

  setOpacity(opacity: number): void {
    this._opacity = opacity;
    if (this._canvas) this._canvas.style.opacity = String(opacity);
  }

  setVisible(visible: boolean): void {
    this._visible = visible;
    if (this._canvas) this._canvas.style.display = visible ? 'block' : 'none';
  }

  private _render(): void {
    if (!this._map || !this._canvas || !this._img || !this._gridLat || !this._gridLng) return;

    const w = this._img.naturalWidth;
    const h = this._img.naturalHeight;
    if (w === 0 || h === 0) return;

    const rows = GRID + 1;
    const cols = GRID + 1;

    const px: number[][] = [];
    const py: number[][] = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    for (let j = 0; j < rows; j++) {
      const pxRow: number[] = [];
      const pyRow: number[] = [];
      for (let i = 0; i < cols; i++) {
        const pt = this._map!.latLngToLayerPoint(
          L.latLng(this._gridLat![j][i], this._gridLng![j][i]),
        );
        pxRow.push(pt.x);
        pyRow.push(pt.y);
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
      px.push(pxRow);
      py.push(pyRow);
    }

    const cw = Math.ceil(maxX - minX);
    const ch = Math.ceil(maxY - minY);

    if (cw <= 0 || ch <= 0 || cw > 8192 || ch > 8192) {
      this._canvas.width = 0;
      this._canvas.height = 0;
      return;
    }

    this._canvas.width = cw;
    this._canvas.height = ch;
    this._canvas.style.width = cw + 'px';
    this._canvas.style.height = ch + 'px';

    const ctx = this._canvas.getContext('2d')!;
    ctx.clearRect(0, 0, cw, ch);

    const cellW = w / GRID;
    const cellH = h / GRID;

    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const sx0 = i * cellW, sy0 = j * cellH;
        const sx1 = (i + 1) * cellW, sy1 = j * cellH;
        const sx2 = i * cellW, sy2 = (j + 1) * cellH;
        const sx3 = (i + 1) * cellW, sy3 = (j + 1) * cellH;

        const dx0 = px[j][i] - minX, dy0 = py[j][i] - minY;
        const dx1 = px[j][i + 1] - minX, dy1 = py[j][i + 1] - minY;
        const dx2 = px[j + 1][i] - minX, dy2 = py[j + 1][i] - minY;
        const dx3 = px[j + 1][i + 1] - minX, dy3 = py[j + 1][i + 1] - minY;

        this._drawTriangle(ctx, this._img,
          sx0, sy0, sx1, sy1, sx2, sy2,
          dx0, dy0, dx1, dy1, dx2, dy2);

        this._drawTriangle(ctx, this._img,
          sx1, sy1, sx3, sy3, sx2, sy2,
          dx1, dy1, dx3, dy3, dx2, dy2);
      }
    }

    if (this._container) {
      L.DomUtil.setPosition(this._container, L.point(minX, minY));
    }
  }

  private _drawTriangle(
    ctx: CanvasRenderingContext2D, img: HTMLImageElement,
    sx0: number, sy0: number, sx1: number, sy1: number, sx2: number, sy2: number,
    dx0: number, dy0: number, dx1: number, dy1: number, dx2: number, dy2: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(dx0, dy0);
    ctx.lineTo(dx1, dy1);
    ctx.lineTo(dx2, dy2);
    ctx.closePath();
    ctx.clip();

    const [a, b, c, d, e, f] = solveAffineTriangle(
      sx0, sy0, sx1, sy1, sx2, sy2,
      dx0, dy0, dx1, dy1, dx2, dy2,
    );

    ctx.setTransform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
}
