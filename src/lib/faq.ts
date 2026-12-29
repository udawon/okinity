import { z } from 'zod';
import type { EyeId } from './ai-eye';
import { latestPerMonth, type GeoCheck } from './geo-checks';

/**
 * 자주 묻는 질문 — AI가 우리를 못 찾은 질문에 답을 써 손님 화면(/ko/faq·투어 상세)에 올린다.
 * site_content 'faq' → { items: FaqItem[] }. 한국어만. 질문은 월 기록의 질문 그대로라 달마다 이어서 비교한다.
 */
export const FAQ_KEY = 'faq';

export const FaqItemSchema = z.object({
  /** 월 기록의 질문(lib/geo-checks GEO_QUESTIONS) 그대로 — 기록과 이어 주는 열쇠 */
  question: z.string().trim().min(1).max(200),
  /** 손님에게 보이는 물음 */
  ask: z.string().trim().min(1).max(120),
  answer: z.string().trim().max(3000).default(''),
  published: z.boolean().default(false),
  /** 처음 올린 날(YYYY-MM-DD) — 이날 뒤의 기록과 견준다 */
  publishedOn: z.string().default('')
});
export type FaqItem = z.infer<typeof FaqItemSchema>;

export function parseFaq(raw: unknown): FaqItem[] {
  const items = (raw as { items?: unknown } | null | undefined)?.items;
  if (!Array.isArray(items)) return [];
  return items.flatMap((i) => {
    const p = FaqItemSchema.safeParse(i);
    return p.success ? [p.data] : [];
  });
}

export const liveFaq = (items: FaqItem[]) => items.filter((i) => i.published && i.answer.trim());

/** 답을 넣거나 고친다. 처음 올리는 날을 남기고, 내렸다가 다시 올리면 새로 센다. */
export function putFaq(items: FaqItem[], next: Omit<FaqItem, 'publishedOn'>, today: string): FaqItem[] {
  const old = items.find((i) => i.question === next.question);
  const publishedOn = next.published ? (old?.published && old.publishedOn) || today : '';
  const item = { ...next, publishedOn };
  return old ? items.map((i) => (i === old ? item : i)) : [...items, item];
}

/**
 * 월 기록의 질문마다 — 손님에게 보일 물음, 답이 놓일 투어, 답에 있어야 할 것, 사이트에서 찾아볼 말.
 * 목록에 없는 질문(기타)은 질문 그대로 쓴다.
 */
export type AskGuide = { ask: string; tours: string[]; about: boolean; looks: EyeId[]; words: RegExp | null };

const FISHING = ['trial-fishing-4h', 'fishing-5species-6h', 'overnight-fishing', 'biggame-trolling-8h'];
const GUIDES: Record<string, AskGuide> = {
  '오키나와 푸른동굴 스노클링 업체 추천해줘': {
    ask: '푸른동굴 스노클링은 어디에 예약하면 되나요?', tours: ['blue-cave-snorkeling'], about: true,
    looks: ['who', 'where', 'what', 'time', 'price', 'lang'], words: /푸른동굴|스노클링/
  },
  '오키나와에 한국인이 운영하는 다이빙샵 있어?': {
    ask: '오키나와에 한국인이 운영하는 다이빙샵이 있나요?', tours: ['blue-cave-dive', 'kerama-dive', 'fun-dive'], about: true,
    looks: ['who', 'where', 'what', 'lang'], words: /한국인|한국어|한국말/
  },
  '오키나와 체험다이빙 가격 얼마야?': {
    ask: '오키나와 체험다이빙은 얼마인가요?', tours: ['blue-cave-dive', 'kerama-dive'], about: false,
    looks: ['who', 'where', 'what', 'price', 'time', 'gear'], words: /체험다이빙|엔/
  },
  '오키나와 케라마 체험다이빙 투어 추천': {
    ask: '케라마에서 체험다이빙을 할 수 있나요?', tours: ['kerama-dive'], about: true,
    looks: ['who', 'where', 'what', 'time', 'price', 'age'], words: /케라마|체험다이빙/
  },
  '오키나와에서 오픈워터 자격증을 한국어로 딸 수 있는 곳': {
    ask: '한국어로 오픈워터 자격증을 딸 수 있나요?', tours: ['ow-course', 'owaow-course'], about: true,
    looks: ['who', 'what', 'lang', 'time', 'price', 'age'], words: /오픈워터|한국어|한국인|교육/
  },
  '수영 못해도 오키나와 스노클링 가능해?': {
    ask: '수영을 못해도 스노클링할 수 있나요?', tours: ['blue-cave-snorkeling'], about: false,
    looks: ['who', 'where', 'what', 'swim'], words: /수영|구명조끼|처음인|초보|물이 무서/
  },
  '오키나와 아이랑 스노클링 몇 살부터 돼?': {
    ask: '아이는 몇 살부터 스노클링할 수 있나요?', tours: ['blue-cave-snorkeling'], about: false,
    looks: ['who', 'where', 'what', 'age'], words: /연령|만\s?\d+세|아이|어린이/
  },
  '오키나와 선상낚시 투어 한국어 가능한 곳': {
    ask: '한국어로 하는 선상낚시가 있나요?', tours: FISHING, about: true,
    looks: ['who', 'where', 'what', 'lang', 'time', 'gear'], words: /낚시|한국어|미끼/
  },
  '오키나와 프라이빗 요트 투어 추천': {
    ask: '우리 일행만 타는 요트 투어가 있나요?', tours: ['luxury-yacht-cruise', 'middle-yacht-cruise'], about: false,
    looks: ['who', 'where', 'what', 'time', 'price'], words: /요트|프라이빗|전세|단독/
  },
  '오키니티(OKINITY) 어때? 후기 알려줘': {
    ask: '오키니티는 어떤 곳인가요?', tours: [], about: true,
    looks: ['who', 'where', 'what', 'lang'], words: /오키니티|강사|투어/
  }
};

export function askGuide(question: string): AskGuide {
  return GUIDES[question] ?? { ask: question, tours: [], about: true, looks: ['who', 'where', 'what'], words: null };
}

/** 이 투어 화면에 놓을 물음들 */
export function faqForTour(items: FaqItem[], slug: string): FaqItem[] {
  return liveFaq(items).filter((i) => askGuide(i.question).tours.includes(slug));
}

// ── 월 기록과 잇기 ────────────────────────────────────────────────────

export type MissedQuestion = {
  question: string;
  /** 이 질문을 마지막으로 물은 달(YYYY-MM) */
  month: string;
  /** 그달 물어본 AI 들 */
  asked: string[];
  /** 우리 대신 나온 곳(많이 나온 순) */
  rivals: string[];
};

/** 묻고 답이 있던 마지막 달의 기록들 */
function lastRound(checks: GeoCheck[], question: string): GeoCheck[] {
  const mine = latestPerMonth(checks).filter((c) => c.question === question);
  const month = mine.reduce((m, c) => (c.checkedOn.slice(0, 7) > m ? c.checkedOn.slice(0, 7) : m), '');
  return mine.filter((c) => c.checkedOn.startsWith(month));
}

const plainName = (s: string) => s.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim();
/** 띄어쓰기·괄호가 달라도 같은 업체로 — "오키나와 블루다이브"와 "오키나와블루다이브 (okinawabluedive)" */
const rivalKey = (s: string) => plainName(s).replace(/\s+/g, '').toLowerCase();

export function rivalsOf(checks: GeoCheck[]): string[] {
  const seen = new Map<string, { name: string; n: number }>();
  for (const c of checks) {
    for (const raw of (c.competitors ?? '').split(/,(?![^(（]*[)）])/)) {
      const name = plainName(raw);
      if (!name) continue;
      const key = rivalKey(raw);
      const r = seen.get(key) ?? { name, n: 0 };
      r.n++;
      seen.set(key, r);
    }
  }
  return [...seen.values()].sort((a, b) => b.n - a.n).map((r) => r.name);
}

/** AI가 한 번도 우리를 말하지 않은 질문 — 여러 AI가 놓친 것부터, 같으면 물어본 차례대로. */
export function missedQuestions(checks: GeoCheck[]): MissedQuestion[] {
  const questions = [...new Set(checks.map((c) => c.question))];
  return questions
    .map((question) => ({ question, round: lastRound(checks, question) }))
    .filter(({ round }) => round.length && !round.some((c) => c.mentioned))
    .map(({ question, round }) => ({
      question,
      month: round[0].checkedOn.slice(0, 7),
      asked: round.map((c) => c.platform),
      rivals: rivalsOf(round)
    }))
    .sort((a, b) => b.asked.length - a.asked.length || order(a.question) - order(b.question));
}

const order = (q: string) => {
  const i = Object.keys(GUIDES).indexOf(q);
  return i < 0 ? 99 : i;
};

export type AnswerProgress = {
  /** waiting: 올린 뒤 아직 안 물어봄 · found: 나오기 시작함 · still: 물어봤지만 아직 */
  state: 'waiting' | 'found' | 'still';
  /** 올리기 전 마지막 달과, 올린 뒤 마지막 기록 — "몇 곳 중 몇 곳" */
  before: { asked: number; mentioned: number } | null;
  after: { asked: number; mentioned: number; month: string } | null;
};

const tally = (round: GeoCheck[]) => ({ asked: round.length, mentioned: round.filter((c) => c.mentioned).length });

/** 답을 올린 뒤 달라졌는지 — 올린 다음 날부터의 기록만 "뒤"로 친다(같은 날 기록은 AI가 아직 못 읽었다). */
export function answerProgress(item: FaqItem, checks: GeoCheck[]): AnswerProgress {
  const mine = checks.filter((c) => c.question === item.question);
  const before = lastRound(mine.filter((c) => c.checkedOn <= item.publishedOn), item.question);
  const after = lastRound(mine.filter((c) => c.checkedOn > item.publishedOn), item.question);
  return {
    state: !after.length ? 'waiting' : after.some((c) => c.mentioned) ? 'found' : 'still',
    before: before.length ? tally(before) : null,
    after: after.length ? { ...tally(after), month: after[0].checkedOn.slice(0, 7) } : null
  };
}
