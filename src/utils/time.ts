interface YearRange {
  yearStart: number;
  yearEnd: number | null;
}

export function isActiveAtYear(item: YearRange, year: number): boolean {
  if (year < item.yearStart) return false;
  if (item.yearEnd === null) return true;
  return year < item.yearEnd;
}

export function formatYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BC`;
  if (year === 0) return '1 AD';
  return `${year} AD`;
}

export function yearToSliderPos(year: number, min: number, max: number): number {
  return ((year - min) / (max - min)) * 100;
}

export function sliderPosToYear(pos: number, min: number, max: number): number {
  return Math.round(min + (pos / 100) * (max - min));
}
