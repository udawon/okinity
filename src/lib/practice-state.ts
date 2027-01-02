import type { Json } from './site-content';
import type { Inquiry } from './inquiries/types';
import type { GeoCheck } from './geo-checks';
import type { SettlementMap } from './inquiry-settlement';
import { addDays } from './admin-dashboard';
import { FAQ_KEY, type FaqItem } from './faq';
import { STARTERS } from './faq-starters';
import { CARDS_KEY, type Card } from './cards';
import { EVENTS_KEY, eventLine, type SeaEvent } from './events';
import { joinMessage } from './inquiries/types';
import { buildProduct } from './inquiry-product';
import { okinawaTodayKey } from './okinawa-date';
import { TOUR_CATALOG } from './tour';

/**
 * 연습판의 내용물 — 가짜 손님과, 연습으로 저장한 것만 담는다. 실제 글은 저장소에서 읽어 와 그 위에 덮어 보인다.
 * 순수 모듈(보관은 lib/practice).
 */
export type PracticeState = {
  /** 연습으로 저장한 글(site_content 키 → 값) */
  content: Record<string, Json>;
  inquiries: Inquiry[];
  /** 연습으로 적은 AI 답변 기록("날짜|플랫폼" → 기록). 실제 기록의 같은 자리를 덮는다 */
  geo: Record<string, GeoCheck[]>;
};

/** 실제 값을 연습판에 보이지 않을 키 — 손님·정산 금액·인스타그램 열쇠 */
const PRIVATE_KEYS = ['inquiry_settlement', 'tour_prices', 'sns_account'] as const;

/** 실제 저장본에서 연습판에 내보낼 것만 — 비공개 초안과 정산은 뺀다. */
export function publicContent(real: Record<string, Json>): Record<string, Json> {
  const out: Record<string, Json> = {};
  for (const [key, value] of Object.entries(real)) {
    if ((PRIVATE_KEYS as readonly string[]).includes(key)) continue;
    const items = (value as { items?: unknown }).items;
    out[key] =
      (key === 'blog' || key === 'notice') && Array.isArray(items)
        ? { ...value, items: items.filter((p) => (p as { published?: unknown } | null)?.published === true) }
        : value;
  }
  return out;
}

/** 처음 여는 연습판에 이미 올려 둔 답 — 스노클링 화면에 놓일 것만. 나머지는 읽고 올려 보게 남긴다. */
const seedFaq = (): Json => ({
  items: STARTERS.filter((s) => s.tours.includes('blue-cave-snorkeling')).map(
    ({ question, ask, answer }): FaqItem => ({ question, ask, answer, published: true, publishedOn: '2026-12-30' })
  )
});

/** 연습판의 예시 행사 — 실제 행사가 아니다. 이름에도 그렇게 적는다. */
const SEED_EVENT = 'e0sample';
const seedEvent = (today: string): SeaEvent => ({
  id: SEED_EVENT, title: '예시 행사', benefit: '수중 사진 원본을 모두 드려요',
  body: '시안에서만 보이는 예시예요. 실제로 하는 행사가 아니에요.',
  photo: '/cdn/media/blog/1794521104713-k5njpx.webp', from: today, to: addDays(today, 29), showFrom: today, tours: [], off: { kind: 'person', amount: 1000 }, published: true
});
/** 연습판에 이미 올린 것으로 둔 카드 — 실제 기록(5월 30일 치비시)에서 만든 그대로다. 가짜 손님 한 명이 이 카드를 보고 왔다 */
const SEED_CARD = 'ckwigmn';
function seedCard(today: string): Card {
  const on = addDays(today, -6);
  const shot = (name: string, fx: number) => ({ url: `/cdn/media/blog/${name}.webp`, head: '', line: '', fx, fy: 0.5, at: undefined });
  const shots = [shot('1783371043588-kcbh6u', 0.42), shot('1783371085747-4rg6ju', 0.5)];
  return {
    code: SEED_CARD, kind: 'log', from: 'b-mr9ommeo-57c4', title: '치비시에서 만난 거북이', sub: '5월 30일 · 체험다이빙', slug: 'kerama-dive', shots,
    caption: '5월 30일, 치비시 체험다이빙.\n\n투어와 예약은 프로필 링크에 있어요.\n\n#오키나와 #오키나와여행 #오키나와다이빙 #체험다이빙 #치비시 #오키니티',
    state: 'approved', on, cover: shots[0].url, sent: { instagram: { on, url: '', id: 'practice' }, kakao: { on, url: '', id: '' } }
  };
}

/** 실제 글 위에 연습으로 저장한 글을 덮는다. keys 를 주면 그 키만. */
export function withPractice(
  real: Record<string, Json>,
  state: PracticeState,
  keys: string[] | null
): Record<string, Json> {
  const out = publicContent(real);
  if (!out[FAQ_KEY] && (!keys || keys.includes(FAQ_KEY))) out[FAQ_KEY] = seedFaq();
  const today = okinawaTodayKey();
  if (!out[EVENTS_KEY] && (!keys || keys.includes(EVENTS_KEY))) out[EVENTS_KEY] = { items: [seedEvent(today)] };
  if (!out[CARDS_KEY] && (!keys || keys.includes(CARDS_KEY))) out[CARDS_KEY] = { items: [seedCard(today)] };
  for (const [key, value] of Object.entries(state.content)) if (!keys || keys.includes(key)) out[key] = value;
  return out;
}

export function mergeGeo(real: GeoCheck[], state: PracticeState): GeoCheck[] {
  const kept = real.filter((c) => !state.geo[`${c.checkedOn}|${c.platform}`]);
  return [...kept, ...Object.values(state.geo).flat()].sort(
    (a, b) => b.checkedOn.localeCompare(a.checkedOn) || a.createdAt.localeCompare(b.createdAt)
  );
}

const product = (slug: string, extra?: string) => {
  const t = TOUR_CATALOG.find((x) => x.slug === slug);
  return t ? buildProduct(t.categoryTitle, t.name, extra) : '';
};

type Seed = Omit<Inquiry, 'id' | 'createdAt' | 'contact' | 'email' | 'name'> & {
  name: string;
  /** 접수한 때 — 지금부터 몇 시간 전 */
  hoursAgo: number;
};

/** 처음 여는 연습판 — 손님은 모두 지어낸 이름이다. */
export function seedPractice(today: string, now: Date): PracticeState {
  const day = (n: number) => addDays(today, n);
  const seeds: Seed[] = [
    { name: '연습 김파도', hoursAgo: 3, product: product('kerama-dive'), date: day(9), time: '09:00', people: 2, status: 'tentative', message: joinMessage({ medicalChecked: true, event: eventLine(seedEvent(today)), eventId: SEED_EVENT, request: '둘 다 수영을 못 해요. 사진 많이 남기고 싶어요!' }), sourceFirst: 'google', sourceLast: 'google' },
    { name: '연습 이산호', hoursAgo: 60, product: product('blue-cave-snorkeling', '프라이빗'), date: day(-1), time: '10:00', people: 3, status: 'confirmed', scheduledTime: '10:00', sourceFirst: `instagram#${SEED_CARD}`, sourceLast: `instagram#${SEED_CARD}` },
    { name: '연습 박거북', hoursAgo: 90, product: product('blue-cave-dive'), date: day(1), time: '08:00', people: 2, status: 'confirmed', scheduledTime: '08:30' },
    { name: '연습 최물결', hoursAgo: 120, product: product('fishing-5species-6h', '미들 클래스'), date: day(4), time: '', people: 4, status: 'confirmed', note: '아이스박스 가져오신대요' },
    { name: '연습 정노을', hoursAgo: 200, product: product('ow-course'), date: day(16), people: 1, status: 'confirmed' },
    { name: '연습 한바람', hoursAgo: 24 * 21, product: product('fun-dive'), date: day(-14), time: '09:00', people: 2, status: 'done', scheduledTime: '09:00' },
    { name: '연습 오니모', hoursAgo: 24 * 40, product: product('blue-cave-snorkeling', '일반'), date: day(-33), time: '13:00', people: 4, status: 'done', scheduledTime: '13:00' },
    { name: '연습 문조류', hoursAgo: 24 * 30, product: product('luxury-yacht-cruise'), date: day(-20), people: 6, status: 'canceled', note: '비행기 결항' }
  ];
  const inquiries: Inquiry[] = seeds.map(({ hoursAgo, ...s }, i) => ({
    ...s,
    id: `practice-${i + 1}`,
    createdAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
    contact: `010-0000-000${i + 1}`,
    email: `guest${i + 1}@example.com`
  }));
  const settled = (i: number, amountJPY: number, amountKRW: number) => ({
    confirmedDate: inquiries[i].date ?? '',
    amountJPY,
    amountKRW
  });
  const items: SettlementMap = {
    [inquiries[1].id]: settled(1, 24000, 226000),
    [inquiries[5].id]: settled(5, 36000, 339000),
    [inquiries[6].id]: settled(6, 24000, 226000)
  };
  return { content: { inquiry_settlement: { items }, tour_prices: { prices: {} } }, inquiries, geo: {} };
}
