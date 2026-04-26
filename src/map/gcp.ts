export interface GCPPair {
  id: string;
  imagePoint: [number, number];
  mapPoint: [number, number];
}

function solveLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const augmented = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(augmented[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(augmented[row][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = row;
      }
    }

    if (maxRow !== col) {
      [augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]];
    }

    const pivot = augmented[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = augmented[row][col] / pivot;
      for (let j = col; j <= n; j++) {
        augmented[row][j] -= factor * augmented[col][j];
      }
    }
  }

  const solution = new Array(n);
  for (let row = n - 1; row >= 0; row--) {
    let sum = augmented[row][n];
    for (let j = row + 1; j < n; j++) {
      sum -= augmented[row][j] * solution[j];
    }
    solution[row] = sum / augmented[row][row];
  }

  return solution;
}

function solveNormalEquations(A: number[][], b: number[]): number[] {
  const rows = A.length;
  const cols = A[0].length;

  const AtA: number[][] = Array.from({ length: cols }, () => new Array(cols).fill(0));
  const Atb: number[] = new Array(cols).fill(0);

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < cols; j++) {
      let sum = 0;
      for (let k = 0; k < rows; k++) {
        sum += A[k][i] * A[k][j];
      }
      AtA[i][j] = sum;
    }
    let sum = 0;
    for (let k = 0; k < rows; k++) {
      sum += A[k][i] * b[k];
    }
    Atb[i] = sum;
  }

  return solveLinearSystem(AtA, Atb);
}

function computeAffineTransform(pairs: GCPPair[]): number[] {
  const A: number[][] = [];
  const b: number[] = [];

  for (const pair of pairs) {
    const [sx, sy] = pair.imagePoint;
    const [dx, dy] = pair.mapPoint;

    A.push([sx, sy, 1, 0, 0, 0]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1]);
    b.push(dy);
  }

  if (pairs.length === 3) {
    return solveLinearSystem(A, b);
  }

  return solveNormalEquations(A, b);
}

function computePerspectiveTransform(pairs: GCPPair[]): number[] {
  const A: number[][] = [];
  const b: number[] = [];

  for (const pair of pairs) {
    const [sx, sy] = pair.imagePoint;
    const [dx, dy] = pair.mapPoint;

    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  if (pairs.length === 4) {
    return solveLinearSystem(A, b);
  }

  return solveNormalEquations(A, b);
}

function applyAffineTransform(params: number[], x: number, y: number): [number, number] {
  const [a, b, c, d, e, f] = params;
  const dx = a * x + b * y + c;
  const dy = d * x + e * y + f;
  return [dx, dy];
}

function applyPerspectiveTransform(params: number[], x: number, y: number): [number, number] {
  const [h0, h1, h2, h3, h4, h5, h6, h7] = params;
  const w = h6 * x + h7 * y + 1;
  const dx = (h0 * x + h1 * y + h2) / w;
  const dy = (h3 * x + h4 * y + h5) / w;
  return [dx, dy];
}

export function computeCornersFromGCPs(
  pairs: GCPPair[],
  imageWidth: number,
  imageHeight: number
): [[number, number], [number, number], [number, number], [number, number]] {
  const useAffine = pairs.length === 3;
  const params = useAffine
    ? computeAffineTransform(pairs)
    : computePerspectiveTransform(pairs);

  const applyTransform = useAffine ? applyAffineTransform : applyPerspectiveTransform;

  const nw = applyTransform(params, 0, 0);
  const ne = applyTransform(params, imageWidth, 0);
  const se = applyTransform(params, imageWidth, imageHeight);
  const sw = applyTransform(params, 0, imageHeight);

  return [nw, ne, se, sw];
}
