import { z } from 'zod';
import { getTourCatalogEntry } from './tour';

/**
 * 시즌 행사와 할인 — 포뇨강사가 폰으로 올리고, 정한 기간에만 손님 화면에 초대장으로 떠오른다.
 * site_content 'events' → { items: SeaEvent[] }. 한국어만.
 * 혜택은 어디서나 앞에, 할인 금액은 투어 상세와 예약에서만 보인다(원님 결정). 순수 모듈.
 */
export const EVENTS_KEY = 'events';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const OFF_KINDS = ['none', 'person', 'team', 'percent'] as const;

export const SeaEventSchema = z.object({
  id: z.string().regex(/^e[a-z0-9]{4,11}$/),
  title: z.string().trim().min(1).max(40),
  /** 손님이 얻는 것 — 초대장에서 제목 다음으로 크다 */
  benefit: z.string().trim().min(1).max(60),
  body: z.string().trim().max(1500).default(''),
  photo: z.string().max(500).default(''),
  /** 이 기간에 오시는 분께 */
  from: day,
  to: day,
  /** 초대장이 떠오르기 시작하는 날 */
  showFrom: day,
  /** 해당하는 투어. 비어 있으면 모든 투어 */
  tours: z.array(z.string()).default([]),
  off: z.object({ kind: z.enum(OFF_KINDS), amount: z.number().int().min(0).max(1_000_000) }).default({ kind: 'none', amount: 0 }),
  published: z.boolean().default(false)
});
export type SeaEvent = z.infer<typeof SeaEventSchema>;

export function parseEvents(raw: unknown): SeaEvent[] {
  const items = (raw as { items?: unknown } | null | undefined)?.items;
  if (!Array.isArray(items)) return [];
  return items.flatMap((i) => {
    const p = SeaEventSchema.safeParse(i);
    return p.success && p.data.from <= p.data.to ? [p.data] : [];
  });
}

/** draft 안 올림 · soon 올렸지만 아직 안 보임 · live 손님에게 보이는 중 · over 끝남 */
export type EventState = 'draft' | 'soon' | 'live' | 'over';
export function eventState(e: SeaEvent, today: string): EventState {
  if (today > e.to) return 'over';
  if (!e.published) return 'draft';
  return today < e.showFrom ? 'soon' : 'live';
}

/** 지금 손님에게 보이는 행사 — 먼저 끝나는 것부터. */
export const liveEvents = (items: SeaEvent[], today: string): SeaEvent[] =>
  items.filter((e) => eventState(e, today) === 'live').sort((a, b) => a.to.localeCompare(b.to) || a.id.localeCompare(b.id));

const covers = (e: SeaEvent, slug: string) => !e.tours.length || e.tours.includes(slug);

/** 이 투어 화면에 보일 행사 — 투어를 콕 집은 행사가 먼저. */
export function eventForTour<T extends SeaEvent>(live: T[], slug: string): T | undefined {
  const mine = live.filter((e) => covers(e, slug));
  return mine.find((e) => e.tours.length) ?? mine[0];
}

/** 이 투어를 이 날짜에 신청하면 붙는 행사. 날짜를 정하지 않았으면 투어만 본다. */
export function eventForBooking<T extends SeaEvent>(live: T[], slug: string, date?: string): T | undefined {
  if (!slug) return undefined;
  return eventForTour(date ? live.filter((e) => e.from <= date && date <= e.to) : live, slug);
}

/**
 * 손님 화면이 보낸 행사를 서버가 다시 확인한다 — 열려 있고, 이 투어·날짜에 해당할 때만.
 * 어제까지 열려 있던 것도 받는다: 화면을 열어 둔 사이 자정이 지난 손님이 본 혜택을 잃지 않게.
 */
export function bookedEvent(items: SeaEvent[], q: { id: string; slug: string; date?: string; today: string }): SeaEvent | undefined {
  const yesterday = new Date(Date.parse(`${q.today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const live = items.filter((e) => e.id === q.id && [q.today, yesterday].some((d) => eventState(e, d) === 'live'));
  return eventForBooking(live, q.slug, q.date);
}

const md = (key: string) => `${Number(key.slice(5, 7))}월 ${Number(key.slice(8, 10))}일`;
/** "1월 2일부터 31일까지" · "12월 20일부터 1월 5일까지" · 하루면 "1월 2일" */
export function periodText(from: string, to: string): string {
  if (from === to) return md(from);
  return from.slice(0, 7) === to.slice(0, 7) ? `${md(from)}부터 ${Number(to.slice(8, 10))}일까지` : `${md(from)}부터 ${md(to)}까지`;
}

const yen = (n: number) => `${n.toLocaleString('ko-KR')}엔`;
/** 할인을 말로 — 투어 상세와 예약에서만 쓴다. 할인이 없으면 빈 값 */
export function offText(off: SeaEvent['off']): string {
  if (!off.amount) return '';
  return off.kind === 'person' ? `한 분마다 ${yen(off.amount)} 할인` : off.kind === 'team' ? `한 팀에 ${yen(off.amount)} 할인` : off.kind === 'percent' ? `${off.amount}% 할인` : '';
}

/** 할인해서 빠지는 금액(엔). 합계를 모르면 정률 할인은 계산하지 않는다. */
export function offYen(off: SeaEvent['off'], people: number, total: number | null): number | null {
  if (!off.amount || off.kind === 'none') return null;
  const cut = off.kind === 'person' ? off.amount * people : off.kind === 'team' ? off.amount : total === null ? null : Math.round((total * off.amount) / 100);
  return cut === null ? null : total === null ? cut : Math.min(cut, total);
}

/** 예약 기록에 남는 한 줄 — 강사가 당일 이대로 받는다. */
export const eventLine = (e: Pick<SeaEvent, 'title' | 'benefit' | 'off'>): string => [e.title, [e.benefit, offText(e.off)].filter(Boolean).join(', ')].join(' — ');

export const tourNames = (slugs: string[]): string[] => slugs.flatMap((s) => getTourCatalogEntry(s)?.name ?? []);

/** 올리기 전에 막을 것 — 사람 말로. 괜찮으면 null */
export function eventProblem(e: SeaEvent, today: string): string | null {
  if (e.from > e.to) return '끝나는 날이 시작하는 날보다 빨라요.';
  if (e.to < today) return '이미 지난 기간이에요.';
  if (e.showFrom > e.to) return '초대장이 보이기 시작하는 날이 행사보다 늦어요.';
  if (e.off.kind !== 'none' && !e.off.amount) return '할인 금액을 적어 주세요.';
  if (e.off.kind === 'percent' && e.off.amount > 90) return '할인은 90%까지만 적을 수 있어요.';
  return null;
}

export const putEvent = (items: SeaEvent[], next: SeaEvent): SeaEvent[] =>
  items.some((e) => e.id === next.id) ? items.map((e) => (e.id === next.id ? next : e)) : [next, ...items];
