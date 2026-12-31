import { isTourPublished, type TourDetail } from './tour';

/**
 * 홈의 "인생샷 n장 무료"에 쓰는 투어 요약 — 무료 수중사진 장수를 어드민 저장값에서 뽑는다(코드에 적지 않는다).
 * 가격(2026-12-26)과 소요 시간(2026-12-31)은 홈에 싣지 않는다(원님 결정).
 */
export type TourBrief = {
  slug: string;
  /** 공개한 투어인지 — 준비 중인 투어는 묶음 계산에서 뺀다 */
  open: boolean;
  /** 포함 사항에 적힌 무료 사진 장수. 적혀 있지 않으면 null → 화면에서 약속하지 않는다 */
  photos: number | null;
};

/** 포함 사항(한국어 저장본)의 "…사진 10장" → 10 */
export function freePhotoCount(included: string): number | null {
  const n = Number(/사진\s*(\d{1,3})\s*장/.exec(included)?.[1] ?? 0);
  return n > 0 ? n : null;
}

/** 포함 사항에 수중사진이 있는지 — 투어 상세는 장수 없이 "포함"으로만 말한다 */
export const hasFreePhotos = (included: string): boolean => /수중\s*사진/.test(included);

export function tourBrief(slug: string, detail: TourDetail): TourBrief {
  const open = isTourPublished(detail);
  return { slug, open, photos: open ? freePhotoCount(detail.included) : null };
}

/** 투어 묶음의 무료 사진 — 공개한 투어 모두에 들어 있을 때만, 가장 적은 장수로 말한다. */
export function sharedPhotoCount(all: TourBrief[]): number | null {
  const counts = all.filter((t) => t.open).map((t) => t.photos);
  return counts.length && counts.every((n) => n != null) ? Math.min(...(counts as number[])) : null;
}
