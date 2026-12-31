/**
 * 어드민 첫 화면의 "지금 할 일" — 순수 함수. 맨 앞 하나가 가장 크게 보이고 나머지는 그다음 줄로 간다.
 * 순서(원님 2026-12-28): 새 문의 → 다녀온 투어 기록 → AI가 못 찾은 질문. 그 뒤는 급하지 않은 것.
 */
import { addDays, type SiteCheck } from './admin-dashboard';
import { postTourSlug, type BlogPost } from './blog';
import { missedQuestions, type MissedQuestion } from './faq';
import { effectiveDate, type SettlementMap } from './inquiry-settlement';
import { parseProduct } from './inquiry-product';
import type { Inquiry } from './inquiries/types';
import type { GeoCheck } from './geo-checks';

export type NextTask =
  | { kind: 'inquiry'; inquiry: Inquiry; more: number }
  | ({ kind: 'log' } & RecentTour)
  | { kind: 'answer'; missed: MissedQuestion; more: number }
  | { kind: 'check'; last: string | null }
  | { kind: 'stale'; count: number }
  | { kind: 'site'; check: SiteCheck };

export type NextInput = {
  /** 오키나와 오늘(YYYY-MM-DD)과 지금 시(0~23) */
  today: string;
  hour: number;
  inquiries: Inquiry[];
  settlements: SettlementMap;
  posts: BlogPost[];
  checks: GeoCheck[];
  /** 답을 올린 질문 */
  answered: string[];
  site: SiteCheck[];
};

const LOG_DAYS = 3;
/** 투어가 끝났다고 보는 때 — 시작하고 네 시간 뒤, 시각을 모르면 오후 세 시 */
const doneHour = (time: string) => (/^\d{1,2}:/.test(time) ? Number(time.split(':')[0]) + 4 : 15);

/** draft: "나중에"로 두고 아직 올리지 않은 글의 id */
export type RecentTour = { date: string; slug: string; people: number; draft?: string };

/** 최근 사흘 안에 다녀왔는데 아직 올린 글이 없는 투어(최근부터). posts 에는 두어 둔 글(초안)도 넣는다. 같은 날 같은 투어는 한 번으로 묶는다. */
export function recentTours(input: Pick<NextInput, 'today' | 'hour' | 'inquiries' | 'settlements' | 'posts'>): RecentTour[] {
  const { today, hour, inquiries, settlements, posts } = input;
  const tours = new Map<string, RecentTour>();
  for (const q of inquiries) {
    if (q.status !== 'confirmed' && q.status !== 'done') continue;
    const date = effectiveDate(settlements[q.id]?.confirmedDate, q.date);
    const slug = parseProduct(q.product).slug;
    if (!slug || date < addDays(today, -LOG_DAYS) || date > today) continue;
    if (date === today && hour < doneHour((q.scheduledTime || q.time || '').trim())) continue;
    const written = posts.filter((p) => p.date === date && [slug, null].includes(postTourSlug(p)));
    if (written.some((p) => p.published)) continue;
    const key = `${date}|${slug}`;
    const seen = tours.get(key) ?? { date, slug, people: 0, ...(written[0] ? { draft: written[0].id } : {}) };
    tours.set(key, { ...seen, people: seen.people + (q.people ?? 0) });
  }
  return [...tours.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function nextTasks(input: NextInput): NextTask[] {
  const { today, hour, inquiries, settlements, posts, checks, answered, site } = input;
  const dateOf = (q: Inquiry) => effectiveDate(settlements[q.id]?.confirmedDate, q.date);
  const out: NextTask[] = [];

  const waiting = inquiries.filter((q) => q.status === 'tentative');
  const stale = waiting.filter((q) => dateOf(q) && dateOf(q) < today);
  const live = waiting.filter((q) => !stale.includes(q)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (live.length) out.push({ kind: 'inquiry', inquiry: live[0], more: live.length - 1 });

  for (const t of recentTours({ today, hour, inquiries, settlements, posts })) out.push({ kind: 'log', ...t });

  const missed = missedQuestions(checks).filter((m) => !answered.includes(m.question));
  if (missed.length) out.push({ kind: 'answer', missed: missed[0], more: missed.length - 1 });

  const last = checks.reduce<string | null>((d, c) => (!d || c.checkedOn > d ? c.checkedOn : d), null);
  if (last && last.slice(0, 7) < today.slice(0, 7)) out.push({ kind: 'check', last });
  if (stale.length) out.push({ kind: 'stale', count: stale.length });
  for (const check of site) if (check.tone === 'warn') out.push({ kind: 'site', check });
  return out;
}
