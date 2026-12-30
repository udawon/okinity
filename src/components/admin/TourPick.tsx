'use client';

import { TOUR_CATALOG } from '@/lib/tour';
import { tourLine } from '@/lib/tour-line';

const GROUPS = [...new Set(TOUR_CATALOG.map((t) => t.categoryId))].map((id) => {
  const tours = TOUR_CATALOG.filter((t) => t.categoryId === id);
  return { id, title: tours[0].categoryTitle, tours };
});

/** 이 물음을 놓을 투어 고르기 — 묶음 이름을 누르면 그 묶음을 한 번에. */
export default function TourPick({ value, onChange, open }: { value: string[]; onChange: (tours: string[]) => void; open: boolean }) {
  const set = (slugs: string[], on: boolean) => onChange(TOUR_CATALOG.map((t) => t.slug).filter((s) => (slugs.includes(s) ? on : value.includes(s))));
  return (
    <details className="part tours-pick" open={open}>
      <summary>
        <b>어느 투어에 보일까요?</b>
        <small aria-live="polite">{tourLine(value)}</small>
      </summary>
      <div>
        {GROUPS.map((g) => {
          const all = g.tours.every((t) => value.includes(t.slug));
          return (
            <fieldset key={g.id}>
              <legend className="sr-only">{g.title}</legend>
              {g.tours.length > 1 && (
                <button type="button" className="all" aria-pressed={all} onClick={() => set(g.tours.map((t) => t.slug), !all)}>
                  {g.title} 모두
                </button>
              )}
              {g.tours.map((t) => (
                <button key={t.slug} type="button" className="chip" aria-pressed={value.includes(t.slug)} onClick={() => set([t.slug], !value.includes(t.slug))}>
                  {t.name}
                </button>
              ))}
            </fieldset>
          );
        })}
      </div>
    </details>
  );
}
