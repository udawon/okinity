import { z } from 'zod';
import { addDays } from './admin-dashboard';
import { answerBots, lastReads, type CrawlerRow } from './crawlers';
import { askGuide, isTracked, missedQuestions, liveFaq, type FaqItem } from './faq';
import { STARTERS } from './faq-starters';
import type { GeoCheck } from './geo-checks';
import { splitSource } from './traffic-source';

/**
 * 노출(검색·AI 답변)을 올리려고 지금 할 일 하나를 고르고, 한 뒤 나아졌는지 숫자로 잇는다(순수 모듈).
 * 숫자는 구글 서치콘솔, 로봇이 읽어 간 기록, 달마다 AI에게 물은 기록, 방문 기록에서만 온다. 모르는 것은 모른다고 말한다.
 */
export const EXPOSURE_KEY = 'exposure_log';

export type Numbers = { clicks: number; impressions: number; position: number };
export const ZERO: Numbers = { clicks: 0, impressions: 0, position: 0 };
export type Row = { name: string; page?: string; now: Numbers; before: Numbers };
export type ListedRow = { path: string; listed: boolean; state: string; link: string };
/** 서치콘솔에서 읽은 것. 없으면 null — 연결 전이거나 못 읽은 것 */
export type SearchData = {
  from: string;
  to: string;
  now: Numbers;
  before: Numbers;
  days: { day: string; impressions: number; clicks: number }[];
  pages: Row[];
  queries: Row[];
  listed: ListedRow[];
  /** 연습판의 지어낸 숫자인지 */
  pretend?: true;
};

const DoneSchema = z.object({
  id: z.string().max(200),
  kind: z.enum(['list', 'bio', 'rank', 'click', 'bot']),
  name: z.string().max(200),
  path: z.string().max(200).default(''),
  query: z.string().max(200).default(''),
  on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** 그때의 28일 숫자. 서치콘솔이 연결돼 있지 않았으면 없음 */
  base: z.object({ clicks: z.number(), impressions: z.number(), position: z.number() }).nullable().default(null)
});
export type Done = z.infer<typeof DoneSchema>;
export function parseDone(raw: unknown): Done[] {
  const items = (raw as { items?: unknown } | null | undefined)?.items;
  return Array.isArray(items) ? items.flatMap((i) => DoneSchema.safeParse(i).data ?? []) : [];
}

/** 이 화면을 만들기 전날 서치콘솔에서 손으로 청한 것 — 뒤에 등록됐는지 이어서 본다 */
const ASKED_2027_01_02 = ['', '/tours/blue-cave-snorkeling', '/tours/blue-cave-dive', '/tours/kerama-dive', '/tours/fun-dive', '/tours/ow-course', '/tours/owaow-course', '/tours/luxury-yacht-cruise', '/tours/trial-fishing-4h', '/tours/fishing-5species-6h', '/tours/overnight-fishing', '/tours/biggame-trolling-8h'].map((p) => `/ko${p}`);
export const withPast = (done: Done[]): Done[] => [
  ...done,
  ...ASKED_2027_01_02.filter((path) => !done.some((d) => d.kind === 'list' && d.path === path)).map((path): Done => ({ id: `list:${path}`, kind: 'list', name: '', path, query: '', on: '2027-01-02', base: null }))
];

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

// ── 지금 할 일 ─────────────────────────────────────────────────────────

export type Task =
  | { kind: 'bot'; id: string; ai: string; gap: number; /** 여럿이 한꺼번에 끊겼는지 */ all: boolean }
  | { kind: 'list'; id: string; path: string; link: string; state: string; more: number }
  | { kind: 'faq'; id: string; question: string; ask: string; ready: number; live: number }
  | { kind: 'answer'; id: string; question: string; ask: string; asked: string[]; rivals: string[]; more: number }
  | { kind: 'bio'; id: string }
  | { kind: 'check'; id: string; last: string | null }
  | { kind: 'rank'; id: string; query: string; page: string; now: Numbers }
  | { kind: 'click'; id: string; path: string; now: Numbers };

/** 구글이 답하기까지 걸리는 동안은 같은 일을 다시 시키지 않는다 */
const LIST_REST = 14;
const PUSH_REST = 28;
/** 올려 둔 답이 이만큼이면 답 올리기를 맨 앞에 두지 않는다 */
const ENOUGH_ANSWERS = 12;

export function exposureTasks(input: {
  today: string;
  search: SearchData | null;
  crawlers: CrawlerRow[];
  faq: FaqItem[];
  checks: GeoCheck[];
  done: Done[];
  /** 최근 방문의 유입처들 */
  sources: string[];
}): Task[] {
  const { today, search, crawlers, faq, checks, done, sources } = input;
  const rested = (kind: Done['kind'], key: string, days: number) => !done.some((d) => d.kind === kind && (d.path === key || d.query === key) && daysBetween(d.on, today) < days);
  const out: Task[] = [];

  // 잘 오던 로봇이 한꺼번에 끊겼으면 사이트가 막힌 것 — 다른 일이 모두 헛수고가 된다. 하나만 뜸한 것은 흔해서 맨 뒤에 둔다
  const stopped = answerBots(crawlers, today).filter((b) => b.state === 'stopped');
  const bots = stopped.filter((b) => rested('bot', b.ai, 7)).map((b): Task => ({ kind: 'bot', id: `bot:${b.ai}`, ai: b.ai, gap: b.gap, all: stopped.length > 1 }));
  if (stopped.length > 1) out.push(...bots);

  const missing = (search?.listed ?? []).filter((p) => !p.listed && rested('list', p.path, LIST_REST));
  if (missing[0]) out.push({ kind: 'list', id: `list:${missing[0].path}`, path: missing[0].path, link: missing[0].link, state: missing[0].state, more: missing.length - 1 });

  const live = liveFaq(faq);
  const up = new Set(live.map((i) => i.question));
  const missed = missedQuestions(checks).filter((m) => !up.has(m.question));
  // 미리 써 둔 답 — AI가 못 찾은 질문의 답이 먼저
  const ready = STARTERS.filter((s) => !up.has(s.question)).sort((a, b) => Number(missed.some((m) => m.question === b.question)) - Number(missed.some((m) => m.question === a.question)));
  const faqTask: Task[] = ready[0] ? [{ kind: 'faq', id: `faq:${ready[0].question}`, question: ready[0].question, ask: ready[0].ask, ready: ready.length, live: live.length }] : [];
  if (live.length < ENOUGH_ANSWERS) out.push(...faqTask);

  const open = missed.filter((m) => !ready.some((s) => s.question === m.question));
  if (open[0]) out.push({ kind: 'answer', id: `answer:${open[0].question}`, question: open[0].question, ask: askGuide(open[0].question).ask, asked: open[0].asked, rivals: open[0].rivals, more: open.length - 1 });

  // 인스타그램·틱톡 소개란의 링크 — 한 번만 바꿔 두면 된다
  if (!done.some((d) => d.kind === 'bio') && !sources.some((s) => splitSource(s).tag && /^(instagram|tiktok)$/.test(splitSource(s).site))) out.push({ kind: 'bio', id: 'bio' });

  const last = checks.reduce<string | null>((d, c) => (!d || c.checkedOn > d ? c.checkedOn : d), null);
  if (!last || last.slice(0, 7) < today.slice(0, 7)) out.push({ kind: 'check', id: `check:${today.slice(0, 7)}`, last });

  if (search) {
    // 조금만 더 오르면 첫 화면에 들 말
    const near = search.queries.filter((q) => q.now.impressions >= 8 && q.now.position > 4 && q.now.position <= 30 && !/오키니티|okinity/i.test(q.name) && rested('rank', q.name, PUSH_REST)).sort((a, b) => b.now.impressions - a.now.impressions);
    if (near[0]) out.push({ kind: 'rank', id: `rank:${near[0].name}`, query: near[0].name, page: near[0].page ?? '', now: near[0].now });
    // 보이기는 하는데 눌리지 않는 화면
    const cold = search.pages.filter((p) => p.now.impressions >= 30 && p.now.position <= 20 && p.now.clicks / p.now.impressions < 0.01 && rested('click', p.name, PUSH_REST)).sort((a, b) => b.now.impressions - a.now.impressions);
    if (cold[0]) out.push({ kind: 'click', id: `click:${cold[0].name}`, path: cold[0].name, now: cold[0].now });
  }
  if (live.length >= ENOUGH_ANSWERS) out.push(...faqTask);
  if (stopped.length === 1) out.push(...bots);
  return out;
}

// ── 하고 나서 ──────────────────────────────────────────────────────────

export type After = { state: string; tone: '' | 'good' | 'bad'; detail: string };
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const rank = (n: Numbers) => (n.impressions ? `${n.position.toFixed(1)}위` : '순위 없음');

/** 한 일 하나가 어떻게 됐는지 — 숫자가 쌓이기 전에는 언제 견줄 수 있는지 말한다. */
export function afterOf(d: Done, input: { today: string; search: SearchData | null; crawlers: CrawlerRow[]; sources: { source: string; count: number }[] }): After {
  const { today, search, crawlers, sources } = input;
  if (d.kind === 'list') {
    const row = search?.listed.find((p) => p.path === d.path);
    const read = lastReads(crawlers, [d.path], d.on)['구글 AI 개요'];
    // 언제 등록됐는지는 구글이 알려 주지 않는다 — 알린 덕분이라고 말하지 않는다
    const listed = row ? (row.listed ? '구글에 등록돼 있어요' : '등록은 아직이에요') : '';
    if (read) return { state: '읽어 감', tone: 'good', detail: [`${md(d.on)}에 알렸고, 구글 로봇이 ${md(read)}에 읽어 갔어요`, listed].filter(Boolean).join('. ') };
    const late = daysBetween(d.on, today) >= LIST_REST;
    return { state: late ? '아직' : '기다리는 중', tone: late ? 'bad' : '', detail: [late ? `${md(d.on)}에 알렸는데 아직 읽어 가지 않았어요` : `${md(d.on)}에 알렸어요. 보통 며칠에서 두 주 걸려요`, listed].filter(Boolean).join('. ') };
  }
  if (d.kind === 'bio') {
    const n = sources.filter((s) => /^(instagram|tiktok)$/.test(splitSource(s.source).site)).reduce((a, s) => a + s.count, 0);
    return { state: `${n}명`, tone: n ? 'good' : '', detail: '최근 30일 동안 인스타그램과 틱톡에서 온 손님' };
  }
  if (d.kind === 'bot') {
    const b = answerBots(crawlers, today).find((x) => x.ai === d.path);
    return b?.lastDay && b.lastDay > d.on ? { state: '다시 옴', tone: 'good', detail: `${md(b.lastDay)}에 다녀갔어요` } : { state: '기다리는 중', tone: '', detail: `${md(d.on)}에 손봤어요` };
  }
  if (!search || !d.base) return { state: '모름', tone: '', detail: '서치콘솔이 연결되기 전에 한 일이라 견줄 숫자가 없어요' };
  const ready = addDays(d.on, 28);
  if (today < ready) return { state: '기다리는 중', tone: '', detail: `고치기 전 28일: ${d.base.impressions}번 보임, ${d.base.clicks}번 눌림. ${md(ready)}부터 견줘 드려요` };
  const row = d.kind === 'rank' ? search.queries.find((q) => q.name === d.query) : search.pages.find((p) => p.name === d.path);
  const now = row?.now ?? ZERO;
  const up = d.kind === 'rank' ? now.impressions > 0 && now.position < d.base.position - 0.5 : now.clicks > d.base.clicks;
  const down = d.kind === 'rank' ? !now.impressions || now.position > d.base.position + 0.5 : now.clicks < d.base.clicks;
  const detail = d.kind === 'rank' ? `${rank(d.base)} → ${rank(now)}, 눌림 ${d.base.clicks}번 → ${now.clicks}번` : `눌림 ${d.base.clicks}번 → ${now.clicks}번, 보임 ${d.base.impressions}번 → ${now.impressions}번`;
  return { state: up ? '나아짐' : down ? '줄어듦' : '그대로', tone: up ? 'good' : down ? 'bad' : '', detail };
}

/** 달마다 묻는 질문 가운데 답을 올린 것 — "나오기 시작했나"를 셀 것이 있는지 */
export const trackedLive = (faq: FaqItem[], checks: GeoCheck[]): FaqItem[] => liveFaq(faq).filter((i) => isTracked(i.question, checks));

/** 몇 배가 됐는지 대신 전후를 나란히 — 숫자가 작을 때 비율은 사람을 속인다 */
export const change = (now: number, before: number): string => (now === before ? '그전과 같아요' : `그전 28일은 ${before.toLocaleString('ko-KR')}번`);
