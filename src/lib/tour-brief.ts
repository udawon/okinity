import { isTourPublished, type TourDetail } from './tour';

/**
 * 홈에 보일 투어 요약 — 소요 시간과 무료 수중사진 장수를 어드민 저장값에서 뽑는다(코드에 적지 않는다).
 * 가격은 홈에 싣지 않는다(2026-12-26 원님 결정).
 */
export type TourBrief = {
  slug: string;
  /** 공개한 투어인지 — 준비 중인 투어는 묶음 계산에서 뺀다 */
  open: boolean;
  duration: string;
  /** 포함 사항에 적힌 무료 사진 장수. 적혀 있지 않으면 null → 화면에서 약속하지 않는다 */
  photos: number | null;
};

export function shortDuration(text: string): string {
  const t = text.replace(/\s*[(（][^)）]*[)）]?\s*$/, '').trim();
  return t.length <= 10 && /\d/.test(t) ? t : '';
}

/** 포함 사항(한국어 저장본)의 "…사진 10장" → 10 */
export function freePhotoCount(included: string): number | null {
  const n = Number(/사진\s*(\d{1,3})\s*장/.exec(included)?.[1] ?? 0);
  return n > 0 ? n : null;
}

/** 장수는 한국어 저장본(base), 글은 그 언어 저장본(local) */
export function tourBrief(slug: string, base: TourDetail, local: TourDetail): TourBrief {
  if (!isTourPublished(base)) return { slug, open: false, duration: '', photos: null };
  return { slug, open: true, duration: shortDuration(local.duration), photos: freePhotoCount(base.included) };
}

/** 길이 비교용 시간 — "4시간" 4, "2일" 48. 못 읽으면 맨 뒤로. */
function hours(text: string): number {
  const n = Number(/\d+/.exec(text)?.[0] ?? NaN);
  if (!Number.isFinite(n)) return Infinity;
  return /일|日|day/i.test(text) ? n * 24 : n;
}

export type CategoryBrief = { duration: string; durationFrom: boolean; photos: number | null };

/** 여러 투어를 한 줄로 — 사진은 모든 투어에 들어 있을 때만, 가장 적은 장수로 말한다. */
export function categoryBrief(all: TourBrief[]): CategoryBrief {
  const tours = all.filter((t) => t.open);
  const durations = [...new Set(tours.map((t) => t.duration).filter(Boolean))].sort((a, b) => hours(a) - hours(b));
  const counts = tours.map((t) => t.photos);
  return {
    duration: durations[0] ?? '',
    durationFrom: durations.length > 1,
    photos: counts.length && counts.every((n) => n != null) ? Math.min(...(counts as number[])) : null
  };
}
