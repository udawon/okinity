/**
 * AI 답 읽기 — 복사한 답을 붙여 넣으면 오키니티 언급·출처, 함께 나온 업체, 참고한 사이트를 찾아 준다.
 * AI를 부르지 않는 글자 찾기다(비용 없음, 붙여 넣은 글은 저장하지 않는다). 추천인지는 사람이 읽고 정한다. 범용 순수 모듈.
 */
import { bare, groupShops, hostOf, joinPlaces, listOf, siteOf } from './geo-places';

export type AnswerRead = {
  mentioned: boolean;
  /** 이름은 나왔지만 "찾지 못했다"는 말로 보임 — 사람이 읽고 정한다 */
  doubt: boolean;
  cited: boolean;
  citedUrl: string;
  /** 전에 적은 적이 있어 알아본 업체 */
  shops: string[];
  /** 답에 링크로 나온 다른 사이트 */
  sites: string[];
  /** 처음 보는 이름 — 업체가 맞는지 사람이 고른다 */
  maybe: string[];
};

const OURS = /오키니티|okinity|포뇨\s?강사|허범영/i;
const OUR_HOST = /(^|\.)okinity\.com$/;
/** AI·검색 화면 자기 주소 — 참고한 사이트가 아니다 */
const NOT_A_SOURCE =
  /(^|\.)(google\.[a-z.]+|gstatic\.com|googleusercontent\.com|googleapis\.com|chatgpt\.com|openai\.com|oaiusercontent\.com|oaistatic\.com|claude\.ai|anthropic\.com|bing\.com|pstatic\.net|w3\.org|schema\.org)$|^(search\.)?naver\.com$/;
const NOT_FOUND = /(찾|확인|검색)[^\n]{0,14}(못|없|어렵|어려|안 )|정보[^\n]{0,10}(없|부족|적)/;

const unescapeHtml = (s: string) =>
  s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const stripTags = (s: string) => unescapeHtml(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** 구글은 링크를 자기 주소로 감싸기도 한다 — google.com/url?q=진짜주소 */
function unwrap(url: string): string {
  try {
    const u = new URL(url);
    const inner = /(^|\.)google\./.test(u.hostname) && u.pathname === '/url' ? (u.searchParams.get('q') ?? u.searchParams.get('url')) : null;
    return inner && /^https?:\/\//.test(inner) ? inner : url;
  } catch {
    return url;
  }
}

const URL_RE = /https?:\/\/[^\s<>"')\]]+/g;
const DOMAIN_RE = /(?<![@\w.-])(?:[a-z0-9-]+\.)+(?:com|net|org|jp|kr|info|shop|me|io|co)(?![\w-])/gi;

function linksIn(text: string, html: string): string[] {
  const hrefs = [...html.matchAll(/href\s*=\s*["'](https?:[^"']+)["']/gi)].map((m) => unescapeHtml(m[1]));
  const urls = text.match(URL_RE) ?? [];
  const bareHosts = text.replace(URL_RE, ' ').match(DOMAIN_RE) ?? [];
  return [...hrefs, ...urls, ...bareHosts].map(unwrap);
}

/** 우리 주소에서 유입 꼬리표(utm)만 떼어 낸다 */
function cleanUrl(link: string): string {
  try {
    const u = new URL(/^https?:/i.test(link) ? link : `https://${link}`);
    for (const k of [...u.searchParams.keys()]) if (k.startsWith('utm_')) u.searchParams.delete(k);
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

/** 굵은 글씨·제목에 흔한, 업체 이름이 아닌 말. 이것을 빼고 남는 글자가 있어야 이름 후보로 본다 */
const COMMON =
  /가격대?|요금|비용|추천|이유|장점|단점|특징|위치|주소|준비물?|주의|포함|정리|비교|난이도|연령|나이|시간|예약|체크|한눈에?|참고|요약|결론|일정|코스|안내|방법|조건|후기|평점|포인트|언어|한국어|한국인|지역|연락처?|영업|대상|기준|푸른동굴|스노클링|체험|스쿠버|다이빙|자격증|오픈워터|수영|구명조끼|낚시|선상|요트|프라이빗|질문|답변|출처|오키나와|투어|업체|강사|여부|선택|확인|좋은|가능|사항|초보자?|아이|가족|케라마|나하|온나손?|차탄|운영|상품|종류|별|샵|꼭|팁|곳|점|및|의|에서|에|을|를|이|가|은|는|와|과|로/g;

function looksLikeName(s: string): boolean {
  if (s.length < 2 || s.length > 25 || /[.!?。~,]$|\d\s*(엔|원|시간|분|명|세|m|km|만|시|월|일|개|곳|%)/i.test(s)) return false;
  if (/(니다|세요|어요|아요|해요|까요|이다)$/.test(s)) return false;
  return bare(s.replace(COMMON, '')).length >= 2;
}

function namesIn(text: string, html: string): string[] {
  const from = [
    ...[...html.matchAll(/<(strong|b|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => stripTags(m[2])),
    ...[...text.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]),
    ...[...text.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => m[1]),
    ...[...text.matchAll(/^\s*\d+[.)]\s+([^\n:–—*[]{2,30}?)\s*(?:[:–—]|$)/gm)].map((m) => m[1])
  ];
  return from.map((s) => s.replace(/\*+/g, '').replace(/^\s*\d+[.)]\s*/, '').replace(/\s*[:：]\s*$/, '').trim());
}

/** known: 지금까지 적은 업체 이름들 */
export function readAnswer({ text, html = '', question, known }: { text: string; html?: string; question: string; known: string[] }): AnswerRead {
  const none: AnswerRead = { mentioned: false, doubt: false, cited: false, citedUrl: '', shops: [], sites: [], maybe: [] };
  if (!text.trim() && !html.trim()) return none;

  const answer = (text.trim() ? text : stripTags(html)).split(question).join(' ');
  const links = linksIn(answer, html);

  // 이름이 나온 문장 — 주소로만 나온 것은 언급이 아니라 출처
  const lines = answer.replace(URL_RE, ' ').replace(/okinity\.com/gi, ' ').split(/[\n!?]|\.\s/).filter((l) => OURS.test(l));
  const mentioned = lines.some((l) => !NOT_FOUND.test(l));

  const ours = links.filter((l) => OUR_HOST.test(hostOf(l) ?? ''));
  const sites = new Map<string, string>();
  for (const l of links) {
    const host = hostOf(l);
    if (!host || OUR_HOST.test(host) || NOT_A_SOURCE.test(host)) continue;
    const key = siteOf(host)?.name ?? host;
    if (!sites.has(key)) sites.set(key, host);
  }

  const flat = bare(answer);
  const longEnough = (k: string) => k.length >= (/[가-힣]/.test(k) ? 3 : 5);
  const groups = groupShops(known);
  const has = (s: string) => groups.filter((g) => [...g.keys].some((k) => longEnough(k) && s.includes(k)));
  const maybe = new Map<string, string>();
  for (const raw of namesIn(answer, html)) {
    const name = raw.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (OURS.test(raw) || hostOf(name) || siteOf(name) || has(bare(raw)).length || !looksLikeName(name)) continue;
    if (!maybe.has(bare(name))) maybe.set(bare(name), name);
  }

  return {
    mentioned,
    doubt: lines.length > 0 && !mentioned,
    cited: ours.length > 0,
    citedUrl: ours.length ? cleanUrl(ours.find((l) => /^https?:/i.test(l)) ?? ours[0]) : '',
    shops: has(flat).map((g) => g.name),
    sites: [...sites.values()],
    maybe: [...maybe.values()].slice(0, 6)
  };
}

/** 붙여 넣은 것을 적던 칸에 보탠다 — 답과 출처 목록을 나누어 붙여도 쌓이고, 손으로 적은 것은 지우지 않는다. */
export function withRead<T extends { mentioned: boolean; cited: boolean; citedUrl: string; shops: string; sites: string }>(row: T, read: AnswerRead): T {
  return {
    ...row,
    mentioned: row.mentioned || read.mentioned,
    cited: row.cited || read.cited,
    citedUrl: row.citedUrl || read.citedUrl,
    shops: joinPlaces(listOf(row.shops), read.shops),
    sites: joinPlaces(listOf(row.sites), read.sites)
  };
}
