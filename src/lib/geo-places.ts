/**
 * AI가 우리 대신 고른 곳 — 월 기록의 "함께 나온 업체" 칸(쉼표로 이은 글자)에서 업체와 사이트를 가려 모은다. 범용 순수 모듈.
 *
 * 한 칸에 업체 이름과 사이트 주소를 함께 둔다(주소 모양이면 사이트). 저장소에 칸을 늘리지 않으려는 것.
 */
import type { GeoCheck } from './geo-checks';

export type SiteKind = 'booking' | 'post' | 'other';
type Site = { name: string; kind: SiteKind };

/** 이름과 주소로 알아보는 사이트. booking: 투어를 올려 파는 곳, post: 글·영상이 올라가는 곳 */
const SITES: (Site & { host: RegExp; words?: RegExp })[] = [
  { name: '클룩', kind: 'booking', host: /(^|\.)klook\.com$/, words: /^(클룩|klook)(?![a-z])/i },
  { name: 'KKday', kind: 'booking', host: /(^|\.)kkday\.com$/, words: /^(kkday|케이케이데이)/i },
  { name: 'WAUG', kind: 'booking', host: /(^|\.)waug\.com$/, words: /^(waug|와그)(?![a-z가-힣])/i },
  { name: '마이리얼트립', kind: 'booking', host: /(^|\.)myrealtrip\.com$/, words: /^(마이리얼트립|myrealtrip)/i },
  { name: '트립닷컴', kind: 'booking', host: /(^|\.)trip\.com$/, words: /^(트립닷컴|trip\.com)/i },
  { name: '트립어드바이저', kind: 'booking', host: /(^|\.)tripadvisor\.[a-z.]+$/, words: /^(트립어드바이저|tripadvisor)/i },
  { name: 'Activity Japan', kind: 'booking', host: /(^|\.)activityjapan\.com$/, words: /^(activity ?japan|액티비티 ?재팬)/i },
  { name: '벨트라', kind: 'booking', host: /(^|\.)veltra\.com$/, words: /^(벨트라|veltra)/i },
  { name: '겟유어가이드', kind: 'booking', host: /(^|\.)getyourguide\.[a-z.]+$/, words: /^(겟유어가이드|getyourguide)/i },
  { name: '비아터', kind: 'booking', host: /(^|\.)viator\.com$/, words: /^(비아터|viator)/i },
  { name: '아소뷰', kind: 'booking', host: /(^|\.)asoview\.com$/, words: /^(아소뷰|asoview)/i },
  { name: '자란넷', kind: 'booking', host: /(^|\.)jalan\.net$/, words: /^(자란넷|jalan)/i },
  { name: '네이버 블로그', kind: 'post', host: /^(m\.)?blog\.naver\.com$/, words: /^네이버 ?블로그/ },
  { name: '네이버 카페', kind: 'post', host: /^(m\.)?cafe\.naver\.com$/, words: /^네이버 ?카페/ },
  { name: '티스토리', kind: 'post', host: /(^|\.)tistory\.com$/, words: /^(티스토리|tistory)/i },
  { name: '브런치', kind: 'post', host: /^brunch\.co\.kr$/, words: /^브런치$/ },
  { name: '유튜브', kind: 'post', host: /(^|\.)(youtube\.com|youtu\.be)$/, words: /^(유튜브|youtube)/i },
  { name: '인스타그램', kind: 'post', host: /(^|\.)instagram\.com$/, words: /^(인스타그램|instagram)/i }
];

const HOST_RE = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#]\S*)?$/i;

/** 주소 모양이면 사이트 이름만(소문자, www.·m. 제거), 아니면 null */
export function hostOf(s: string): string | null {
  const m = HOST_RE.exec(s.trim());
  return m ? m[1].toLowerCase().replace(/^(www|m)\./, '') : null;
}

/** 아는 사이트인지 — 이름("트립닷컴 스노클링 가이드")으로도 주소("kr.trip.com")로도 */
export function siteOf(s: string): Site | null {
  const host = hostOf(s);
  const hit = SITES.find((x) => (host ? x.host.test(host) : x.words?.test(s.trim())));
  return hit ? { name: hit.name, kind: hit.kind } : null;
}

const uniq = (list: string[]) => [...new Set(list.map((s) => s.trim()).filter(Boolean))];

/** 쉼표로 이은 글자를 나눈다 — 괄호 속 쉼표는 두고("홍스타다이브 (차탄, 나하)") */
export const listOf = (text?: string): string[] => uniq((text ?? '').split(/,(?![^(（]*[)）])/));

/** 적힌 글자 → 업체와 사이트 */
export function splitPlaces(text?: string): { shops: string[]; sites: string[] } {
  const all = listOf(text);
  const isSite = (s: string) => Boolean(hostOf(s) || siteOf(s));
  return { shops: all.filter((s) => !isSite(s)), sites: all.filter(isSite) };
}

/** 업체와 사이트 → 저장할 글자 한 줄 */
export const joinPlaces = (shops: string[], sites: string[]): string => uniq([...shops, ...sites]).join(', ');

// ── 같은 업체 묶기 ───────────────────────────────────────────────────

/** 글자와 숫자만 — 띄어쓰기·기호·대소문자 차이를 없앤다 */
export const bare = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const PAREN = /\s*[(（]([^)）]*)[)）]\s*/g;
const plainName = (s: string) => s.replace(PAREN, ' ').replace(/\s+/g, ' ').trim();

/** 한글과 영문으로만 적혀 이어 줄 단서가 없던 같은 업체 */
const SAME = [['오키나와 아쿠아마린', 'Okinawa Aquamarine']].map((names) => names.map(bare));

/** 이 이름을 가리키는 글자들 — 괄호 속은 영문 이름일 때만(동네 이름은 여러 업체가 같이 쓴다) */
function keysOf(raw: string): string[] {
  const inside = [...raw.matchAll(PAREN)].map((m) => m[1]).filter((s) => /[a-z]{3}/i.test(s));
  const keys = [plainName(raw), ...inside].map(bare).filter(Boolean);
  return uniq([...keys, ...SAME.filter((names) => names.some((n) => keys.includes(n))).flat()]);
}

/** 두 낱말이 넘는 이름이 더 긴 이름의 앞이나 뒤에 통째로 있으면 같은 곳 — "세루리안 블루"와 "세루리안 블루 투어 페이지" */
const within = (short: string, long: string) => {
  const [s, l] = [short.toLowerCase(), long.toLowerCase()];
  return s.includes(' ') && (l.startsWith(`${s} `) || l.endsWith(` ${s}`));
};

export type ShopGroup = { name: string; names: Map<string, number>; keys: Set<string> };
const isKorean = (s: string) => /[가-힣]/.test(s);

/** 보여 줄 이름 — 한글, 많이 적힌 것, 짧은 것 순(같으면 먼저 적힌 것) */
function bestName(names: Map<string, number>): string {
  const list = [...names];
  const short = (n: string) => (list.some(([o]) => within(o, n)) ? 1 : 0);
  return list.sort(([a, x], [b, y]) => Number(isKorean(b)) - Number(isKorean(a)) || short(a) - short(b) || y - x)[0][0];
}

/** 표기가 달라도 같은 업체면 한 묶음으로 */
export function groupShops(raws: string[]): ShopGroup[] {
  let groups: ShopGroup[] = [];
  for (const raw of raws) {
    const name = plainName(raw);
    if (!name) continue;
    const mine: ShopGroup = { name, names: new Map([[name, 1]]), keys: new Set(keysOf(raw)) };
    const same = groups.filter((g) => [...mine.keys].some((k) => g.keys.has(k)) || [...g.names.keys()].some((n) => within(n, name) || within(name, n)));
    if (!same.length) {
      groups.push(mine);
      continue;
    }
    const [home, ...others] = same;
    for (const g of [...others, mine]) {
      for (const [n, c] of g.names) home.names.set(n, (home.names.get(n) ?? 0) + c);
      for (const k of g.keys) home.keys.add(k);
    }
    home.name = bestName(home.names);
    groups = groups.filter((g) => !others.includes(g));
  }
  return groups;
}

// ── 모아 보기 ────────────────────────────────────────────────────────

export type Place = { name: string; count: number; questions: string[]; platforms: string[] };
export type SitePlace = Place & { kind: SiteKind };

/** 질문·AI마다 마지막으로 물은 답만 */
function lastAnswers(checks: GeoCheck[]): GeoCheck[] {
  const last = new Map<string, GeoCheck>();
  for (const c of checks) {
    const key = `${c.platform}|${c.question}`;
    const prev = last.get(key);
    if (!prev || c.checkedOn > prev.checkedOn || (c.checkedOn === prev.checkedOn && c.createdAt > prev.createdAt)) last.set(key, c);
  }
  return [...last.values()];
}

const placeFrom = (name: string, seen: GeoCheck[]): Place => ({
  name,
  count: seen.length,
  questions: uniq(seen.map((c) => c.question)),
  platforms: uniq(seen.map((c) => c.platform))
});
const byCount = (a: Place, b: Place) => b.count - a.count;

/** AI가 우리 대신 고른 업체와, 답에 나온 다른 사이트(예약 사이트·글) — 많이 나온 순. 한 답에 두 번 나와도 한 번. */
export function placesOf(checks: GeoCheck[]): { shops: Place[]; sites: SitePlace[] } {
  const answers = lastAnswers(checks).map((check) => ({ check, ...splitPlaces(check.competitors) }));
  const groups = groupShops(answers.flatMap((a) => a.shops));
  const seen = new Map<ShopGroup, GeoCheck[]>(groups.map((g) => [g, []]));
  const sites = new Map<string, Site & { seen: GeoCheck[] }>();
  const add = (list: GeoCheck[], c: GeoCheck) => void (list.includes(c) || list.push(c));

  for (const a of answers) {
    for (const raw of a.shops) {
      const key = bare(plainName(raw));
      const g = groups.find((x) => x.keys.has(key));
      if (g) add(seen.get(g)!, a.check);
    }
    for (const raw of a.sites) {
      const host = hostOf(raw);
      const known = siteOf(raw);
      // 업체 자기 홈페이지는 그 업체로 센다 — flaredive.com 과 FLARE DIVE
      const shop = !known && host ? groups.find((g) => host.split('.').some((label) => g.keys.has(bare(label)))) : undefined;
      if (shop) {
        add(seen.get(shop)!, a.check);
        continue;
      }
      const site = known ?? { name: host ?? raw, kind: 'other' as const };
      const entry = sites.get(site.name) ?? { ...site, seen: [] };
      add(entry.seen, a.check);
      sites.set(site.name, entry);
    }
  }
  return {
    shops: groups.map((g) => placeFrom(g.name, seen.get(g)!)).sort(byCount),
    sites: [...sites.values()].map((s) => ({ ...placeFrom(s.name, s.seen), kind: s.kind })).sort(byCount)
  };
}

/** 우리 대신 나온 곳 이름만 — 업체 먼저, 그다음 아는 사이트 */
export function rivalsOf(checks: GeoCheck[]): string[] {
  const { shops, sites } = placesOf(checks);
  return [...shops, ...sites.filter((s) => s.kind !== 'other')].map((p) => p.name);
}
