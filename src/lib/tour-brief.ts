import {
  bookableOptions,
  classPrice,
  extractAgeRange,
  isTourPublished,
  startingPrice,
  tourHasClasses,
  type AgeRange,
  type TourDetail
} from './tour';
import { firstYenAmount } from './structured-data';

/**
 * 홈에 보일 투어 한 줄 요약 — 가격·소요 시간·나이를 어드민 저장값에서 뽑는다(코드에 가격을 적지 않는다).
 * 금액은 한국어 저장본(base), 글은 그 언어 저장본(local). 금액을 찾지 못하면 null → 화면은 "가격 문의".
 */
export type TourBrief = {
  slug: string;
  /** 가장 낮은 금액(엔). 없으면 null */
  price: number | null;
  /** 그보다 비싼 선택지가 있어 "부터"를 붙여야 하는지 */
  from: boolean;
  duration: string;
  /** 어드민이 적은 나이 글(없으면 빈 값) */
  age: string;
  /** 본문에서 찾은 나이 범위(age 가 비었을 때만) */
  ageRange?: AgeRange;
};

const FROM_MARK = /[~〜～]|부터/;

/** "130,000~150,000 엔"처럼 범위로 적은 금액은 앞(최저) 금액을, 아니면 글의 첫 금액을 쓴다. */
function lowestYenIn(text: string): number | null {
  const range = /([\d,]{4,})\s*(?:엔|円|yen)?\s*[~〜～-]\s*[\d,]{4,}\s*(?:엔|円|yen)/i.exec(text);
  return range ? Number(range[1].replace(/,/g, '')) : firstYenAmount(text);
}

export function shortDuration(text: string): string {
  const t = text.replace(/\s*[(（][^)）]*[)）]?\s*$/, '').trim();
  return t.length <= 10 && /\d/.test(t) ? t : '';
}

/** 여러 금액 중 최저가와 "부터" 여부 */
function lowest(amounts: (number | null)[]): { price: number | null; from: boolean } {
  const list = amounts.filter((n): n is number => n != null && n > 0);
  return list.length ? { price: Math.min(...list), from: new Set(list).size > 1 } : { price: null, from: false };
}

function priceOf(slug: string, base: TourDetail): { price: number | null; from: boolean } {
  if (base.priceMode === 'inquiry') return { price: null, from: false };
  const options = lowest(bookableOptions(slug, base, base).map((o) => o.pricePerPerson));
  if (options.price != null) return options;
  if (base.priceMode === 'perPerson') {
    const p = lowest([startingPrice(base), base.priceSolo]);
    if (p.price != null) return p;
  }
  if (base.priceMode === 'boat') {
    const p = lowest(base.priceTiers.map((t) => t.price));
    if (p.price != null) return p;
  }
  if (tourHasClasses(slug)) {
    const texts = [classPrice(base, 'middle'), classPrice(base, 'luxury')];
    const p = lowest(texts.map(lowestYenIn));
    if (p.price != null) return { price: p.price, from: p.from || texts.some((x) => FROM_MARK.test(x)) };
  }
  const amount = lowestYenIn(base.price);
  return { price: amount, from: amount != null && FROM_MARK.test(base.price) };
}

export function tourBrief(slug: string, base: TourDetail, local: TourDetail): TourBrief {
  if (!isTourPublished(base)) return { slug, price: null, from: false, duration: '', age: '' };
  const age = local.age.trim();
  return {
    slug,
    ...priceOf(slug, base),
    duration: shortDuration(local.duration),
    age,
    ageRange: age ? undefined : (extractAgeRange(local.body) ?? undefined)
  };
}

/** 길이 비교용 시간 — "4시간" 4, "2일" 48. 못 읽으면 맨 뒤로. */
function hours(text: string): number {
  const n = Number(/\d+/.exec(text)?.[0] ?? NaN);
  if (!Number.isFinite(n)) return Infinity;
  return /일|日|day/i.test(text) ? n * 24 : n;
}

export type CategoryBrief = { price: number | null; from: boolean; duration: string; durationFrom: boolean };

export function categoryBrief(tours: Pick<TourBrief, 'price' | 'from' | 'duration'>[]): CategoryBrief {
  const priced = tours.filter((t) => t.price != null);
  const min = lowest(priced.map((t) => t.price));
  const durations = [...new Set(tours.map((t) => t.duration).filter(Boolean))].sort((a, b) => hours(a) - hours(b));
  return {
    price: min.price,
    from: min.from || priced.some((t) => t.from),
    duration: durations[0] ?? '',
    durationFrom: durations.length > 1
  };
}
