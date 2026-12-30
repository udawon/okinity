import { getTourCatalogEntry } from './tour';

/** "푸른동굴 스노클링 외 3곳" */
export function tourLine(tours: string[]): string {
  const [first, ...rest] = tours.flatMap((s) => getTourCatalogEntry(s)?.name ?? []);
  return !first ? '투어 화면에는 놓지 않아요' : rest.length ? `${first} 외 ${rest.length}곳` : first;
}
