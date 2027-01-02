/**
 * 유입처 분류 — 방문·예약 문의가 어디서 왔는지(AI 답변·검색·SNS·직접). 범용 순수 모듈(브라우저·서버 공용).
 * 개인정보 최소화: 사이트 이름(호스트)만 남기고 주소 전체·검색어는 저장하지 않는다.
 * 설계: docs/ai-discussions/20261118-GEO-측정.md
 */

/** 이름이 정해진 유입처. 그 외는 `other:<사이트 이름>`. */
const LABELS = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  perplexity: 'Perplexity',
  gemini: 'Gemini',
  copilot: 'Copilot',
  google: '구글',
  googlemaps: '구글 지도',
  naver: '네이버',
  daum: '다음',
  bing: 'Bing',
  yahoo: '야후',
  instagram: '인스타그램',
  facebook: '페이스북',
  youtube: '유튜브',
  kakao: '카카오',
  line: '라인',
  threads: '스레드',
  tiktok: '틱톡',
  direct: '직접 방문',
  internal: '사이트 내부'
} as const;
type KnownSource = keyof typeof LABELS;

const AI_SOURCES: ReadonlySet<string> = new Set(['chatgpt', 'claude', 'perplexity', 'gemini', 'copilot']);

/** 호스트(소문자, www. 제거) → 유입처. 위에서부터 먼저 맞는 것. */
const HOST_RULES: [RegExp, KnownSource][] = [
  [/^(chatgpt\.com|chat\.openai\.com)$/, 'chatgpt'],
  [/^claude\.ai$/, 'claude'],
  [/(^|\.)perplexity\.ai$/, 'perplexity'],
  [/^(gemini|bard)\.google\.com$/, 'gemini'],
  [/^copilot\.microsoft\.com$/, 'copilot'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
  [/(^|\.)naver\.(com|me)$/, 'naver'],
  [/(^|\.)daum\.net$/, 'daum'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)yahoo\.(com|co\.jp)$/, 'yahoo'],
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)facebook\.com$/, 'facebook'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)kakao\.com$/, 'kakao'],
  [/(^|\.)line\.me$/, 'line'],
  [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)tiktok\.com$/, 'tiktok']
];

/** 주소에 붙은 utm_source 값 → 유입처. AI 답변 링크와, 구글 비즈니스 프로필에 적어 둔 웹사이트 주소(?utm_source=google-maps). */
const UTM_RULES: [RegExp, KnownSource][] = [
  [/^(chatgpt(\.com)?|openai)$/, 'chatgpt'],
  [/^(claude(\.ai)?|anthropic)$/, 'claude'],
  [/^perplexity(\.ai)?$/, 'perplexity'],
  [/^gemini$/, 'gemini'],
  [/^copilot$/, 'copilot'],
  [/^google[-_]?maps?$/, 'googlemaps']
];

/** referrer 가 없을 때 — 앱 안 브라우저(UA)로. */
const UA_RULES: [RegExp, KnownSource][] = [
  [/KAKAOTALK/i, 'kakao'],
  [/Instagram/, 'instagram'],
  [/FBAN|FBAV|FB_IAB/, 'facebook'],
  [/\bLine\//, 'line'],
  [/NAVER\(inapp/i, 'naver']
];

const OTHER_RE = /^other:[a-z0-9.-]{1,70}$/;

/** 우리가 올린 글·행사의 주소에 붙이는 꼬리표 — `?from=instagram-c7k2`. 유입처 id 는 `instagram#c7k2`. */
const FROM_RE = /^([a-z]+)(?:-([a-z0-9]{3,12}))?$/;
const TAG_RE = /^([a-z]+)#([a-z0-9]{3,12})$/;

/** 유입처 id → 사이트와, 어느 게시물인지(없으면 빈 값). */
export function splitSource(id: string): { site: string; tag: string } {
  const m = TAG_RE.exec(id);
  return m ? { site: m[1], tag: m[2] } : { site: id, tag: '' };
}

/** 게시물마다 다른 주소 — 이 주소로 들어온 손님은 어느 게시물을 보고 왔는지 남는다. */
export function taggedUrl(url: string, site: string, tag = ''): string {
  const u = new URL(url);
  u.searchParams.set('from', tag ? `${site}-${tag}` : site);
  return u.toString();
}

function fromOf(url: string): string | null {
  try {
    const m = FROM_RE.exec(new URL(url).searchParams.get('from')?.trim().toLowerCase() ?? '');
    return m && m[1] in LABELS ? (m[2] ? `${m[1]}#${m[2]}` : m[1]) : null;
  } catch {
    return null;
  }
}

function bareHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, '');
}

function hostOf(url: string): string | null {
  try {
    return bareHost(new URL(url).hostname);
  } catch {
    return null;
  }
}

function utmOf(url: string): string | null {
  try {
    return new URL(url).searchParams.get('utm_source')?.trim().toLowerCase() || null;
  } catch {
    return null;
  }
}

/**
 * 유입처 분류 — 우리가 붙인 꼬리표(from) > utm_source(AI 답변 링크·구글 지도) > referrer 사이트 이름 > 앱 안 브라우저 > 직접 방문.
 * host: 우리 사이트 호스트(같으면 'internal').
 */
export function classifySource(input: { referrer?: string; url?: string; ua?: string; host: string }): string {
  const from = input.url ? fromOf(input.url) : null;
  if (from) return from;
  const utm = input.url ? utmOf(input.url) : null;
  if (utm) {
    const hit = UTM_RULES.find(([re]) => re.test(utm));
    if (hit) return hit[1];
  }
  const ref = input.referrer ? hostOf(input.referrer) : null;
  if (ref) {
    if (ref === bareHost(input.host)) return 'internal';
    const hit = HOST_RULES.find(([re]) => re.test(ref));
    if (hit) return hit[1];
    const other = `other:${ref}`;
    return OTHER_RE.test(other) ? other : 'direct';
  }
  const ua = input.ua ?? '';
  const app = UA_RULES.find(([re]) => re.test(ua));
  return app ? app[1] : 'direct';
}

/** AI 답변에서 온 유입인지. */
export function isAiSource(id: string): boolean {
  return AI_SOURCES.has(id);
}

/** 어드민 표시 이름. 꼬리표는 떼고 사이트 이름만. */
export function sourceLabel(id: string): string {
  const { site } = splitSource(id);
  if (site in LABELS) return LABELS[site as KnownSource];
  return site.startsWith('other:') ? site.slice('other:'.length) : site;
}

/** 브라우저가 보낸 값 검증 — 아는 이름(꼬리표 포함)이나 `other:사이트이름`만 통과, 아니면 null. */
export function normalizeSourceId(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  if (splitSource(v).site in LABELS) return v;
  return OTHER_RE.test(v) ? v : null;
}

/** 게시물 이름표 — 꼬리표(코드) → 게시물·행사 이름 */
export type TagNames = Record<string, string>;

/** 예약 문의 유입 표시 — "처음 ChatGPT · 마지막 네이버", 같으면 하나, 없으면 ''. 게시물을 알면 이름까지. */
export function sourceSummary(s: { sourceFirst?: string; sourceLast?: string }, names: TagNames = {}): string {
  const say = (id?: string) => {
    if (!id) return '';
    const { tag } = splitSource(id);
    return tag ? `${sourceLabel(id)} “${names[tag] ?? '지운 게시물'}”` : sourceLabel(id);
  };
  const first = say(s.sourceFirst);
  const last = say(s.sourceLast);
  return first && last && first !== last ? `처음 ${first} · 마지막 ${last}` : first || last;
}

/** 이 문의가 보고 온 게시물·행사 코드 — 마지막으로 본 것이 먼저, 없으면 처음 본 것. 모르면 빈 값. */
export const tagOf = (s: { sourceFirst?: string; sourceLast?: string }): string =>
  splitSource(s.sourceLast ?? '').tag || splitSource(s.sourceFirst ?? '').tag;

/** 꼬리표를 떼고 사이트별로 모은다(많은 순). */
export function bySite(rows: { source: string; count: number }[]): { source: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(splitSource(r.source).site, (counts.get(splitSource(r.source).site) ?? 0) + r.count);
  return [...counts].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count);
}

/** 예약 문의 유입 요약 — 처음 유입처별 수(많은 순), AI 가 처음이나 마지막인 문의. */
export function summarizeInquirySources<T extends { sourceFirst?: string; sourceLast?: string }>(
  inquiries: T[]
): { total: number; tracked: number; ai: T[]; byFirst: { source: string; count: number }[] } {
  return {
    total: inquiries.length,
    tracked: inquiries.filter((i) => i.sourceFirst || i.sourceLast).length,
    ai: inquiries.filter((i) => isAiSource(i.sourceFirst ?? '') || isAiSource(i.sourceLast ?? '')),
    byFirst: bySite(inquiries.flatMap((i) => (i.sourceFirst ? [{ source: i.sourceFirst, count: 1 }] : [])))
  };
}
