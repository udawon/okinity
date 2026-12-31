/**
 * AI·검색 크롤러 구분 — 미들웨어가 운영에서 봇 방문만 기록한다(crawler_visits). 범용 순수 모듈.
 * AI 크롤러는 용도가 다르다(OpenAI 안내 기준): GPTBot=모델 학습, OAI-SearchBot=ChatGPT 검색 색인,
 * ChatGPT-User=사용자가 대화 중 링크를 열게 함. 검색 노출에 중요한 건 검색·사용자 요청 쪽.
 */

export type Crawler = { name: string; kind: 'ai' | 'search' };

/** 위에서부터 먼저 맞는 것(구체적인 이름 먼저). */
const RULES: [RegExp, Crawler][] = [
  [/OAI-SearchBot/i, { name: 'OAI-SearchBot', kind: 'ai' }],
  [/ChatGPT-User/i, { name: 'ChatGPT-User', kind: 'ai' }],
  [/GPTBot/i, { name: 'GPTBot', kind: 'ai' }],
  [/Claude-SearchBot/i, { name: 'Claude-SearchBot', kind: 'ai' }],
  [/Claude-User/i, { name: 'Claude-User', kind: 'ai' }],
  [/ClaudeBot/i, { name: 'ClaudeBot', kind: 'ai' }],
  [/Perplexity-User/i, { name: 'Perplexity-User', kind: 'ai' }],
  [/PerplexityBot/i, { name: 'PerplexityBot', kind: 'ai' }],
  [/Google-CloudVertexBot/i, { name: 'Google-CloudVertexBot', kind: 'ai' }],
  [/DuckAssistBot/i, { name: 'DuckAssistBot', kind: 'ai' }],
  [/MistralAI-User/i, { name: 'MistralAI-User', kind: 'ai' }],
  [/meta-externalagent/i, { name: 'Meta-ExternalAgent', kind: 'ai' }],
  [/Bytespider/i, { name: 'Bytespider', kind: 'ai' }],
  [/CCBot/i, { name: 'CCBot', kind: 'ai' }],
  [/Amazonbot/i, { name: 'Amazonbot', kind: 'ai' }],
  [/Applebot/i, { name: 'Applebot', kind: 'search' }],
  [/Googlebot/i, { name: 'Googlebot', kind: 'search' }],
  [/bingbot/i, { name: 'Bingbot', kind: 'search' }],
  [/Yeti\//i, { name: 'Yeti(네이버)', kind: 'search' }],
  [/Daumoa/i, { name: 'Daumoa(다음)', kind: 'search' }]
];

/** UA → 크롤러. 사람·모르는 봇은 null(기록하지 않음). */
export function crawlerOf(userAgent: string): Crawler | null {
  if (!userAgent) return null;
  return RULES.find(([re]) => re.test(userAgent))?.[1] ?? null;
}

/** 저장할 주소 — 경로만(쿼리 제외), 200자까지. */
export function crawlerPath(pathname: string): string {
  return pathname.split('?')[0].slice(0, 200);
}

const KIND_BY_NAME = new Map(RULES.map(([, c]) => [c.name, c.kind]));

export type CrawlerRow = { day: string; bot: string; path: string };
export type CrawlerSummary = {
  bot: string;
  kind: Crawler['kind'];
  /** 다녀간 날 수 */
  days: number;
  /** 하루·주소 기준 방문 수(같은 날 같은 주소는 1) */
  hits: number;
  lastDay: string;
  /** 많이 본 주소(최대 5개) */
  topPaths: string[];
};

/** 봇별 요약 — AI 먼저, 같은 종류는 방문 수 많은 순. */
export function summarizeCrawlers(rows: CrawlerRow[]): CrawlerSummary[] {
  const byBot = new Map<string, CrawlerRow[]>();
  for (const r of rows) (byBot.get(r.bot) ?? byBot.set(r.bot, []).get(r.bot)!).push(r);
  const out = [...byBot].map(([bot, list]): CrawlerSummary => {
    const paths = new Map<string, number>();
    for (const r of list) paths.set(r.path, (paths.get(r.path) ?? 0) + 1);
    return {
      bot,
      kind: KIND_BY_NAME.get(bot) ?? 'search',
      days: new Set(list.map((r) => r.day)).size,
      hits: list.length,
      lastDay: list.reduce((d, r) => (r.day > d ? r.day : d), ''),
      topPaths: [...paths].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([p]) => p)
    };
  });
  return out.sort((a, b) => (a.kind === b.kind ? b.hits - a.hits : a.kind === 'ai' ? -1 : 1));
}

/**
 * AI 네 곳이 답에 쓸 글을 찾아 두는 로봇 — 이 로봇이 읽어 가야 답에 나올 수 있다.
 * 근거: OpenAI "OAI-SearchBot is used to surface websites in search results in ChatGPT's search features"(developers.openai.com/api/docs/bots),
 * Anthropic "Claude-SearchBot navigates the web to improve search result quality"(support.claude.com 8896518). 학습용(GPTBot·ClaudeBot)은 다르다.
 */
const ANSWER_BOTS = [
  { ai: 'ChatGPT', bot: 'OAI-SearchBot' },
  { ai: '구글 AI 개요', bot: 'Googlebot' },
  { ai: '네이버 AI 브리핑', bot: 'Yeti(네이버)' },
  { ai: 'Claude', bot: 'Claude-SearchBot' }
] as const;

export type AnswerBot = {
  ai: string;
  bot: string;
  /** ok: 꾸준히 옴 · stopped: 오다가 이레 넘게 안 옴 · rare: 한 달에 사흘도 안 옴 · never: 온 적 없음 */
  state: 'ok' | 'stopped' | 'rare' | 'never';
  lastDay: string;
  /** 마지막으로 온 뒤 지난 날 */
  gap: number;
  /** 최근 30일에 다녀간 날 수 */
  days: number;
};

const STOPPED_AFTER = 7;
const FEW_DAYS = 3;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function answerBots(rows: CrawlerRow[], today: string): AnswerBot[] {
  return ANSWER_BOTS.map(({ ai, bot }) => {
    const all = [...new Set(rows.filter((r) => r.bot === bot).map((r) => r.day))].sort();
    const lastDay = all.at(-1) ?? '';
    if (!lastDay) return { ai, bot, state: 'never', lastDay, gap: 0, days: 0 };
    const gap = daysBetween(lastDay, today);
    const days = all.filter((d) => daysBetween(d, today) < 30).length;
    const state = gap >= STOPPED_AFTER && all.length >= FEW_DAYS ? 'stopped' : days < FEW_DAYS ? 'rare' : 'ok';
    return { ai, bot, state, lastDay, gap, days };
  });
}

/** 이 주소들을 AI마다 마지막으로 읽어 간 날. after 를 주면 그날 뒤의 것만(올린 날은 아직 못 읽었을 수 있다). */
export function lastReads(rows: CrawlerRow[], paths: string[], after = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const ai = ANSWER_BOTS.find((b) => b.bot === r.bot)?.ai;
    if (!ai || !paths.includes(r.path) || r.day <= after) continue;
    if (!out[ai] || r.day > out[ai]) out[ai] = r.day;
  }
  return out;
}
