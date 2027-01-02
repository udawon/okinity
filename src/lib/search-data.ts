import 'server-only';
import { unstable_cache } from 'next/cache';
import { addDays } from './admin-dashboard';
import { googleKey } from './accounts';
import { ZERO, type Numbers, type Row, type SearchData } from './exposure';
import { practiceMode } from './practice-mode';
import { accessToken, inspect, searchHits, type GoogleKey, type Hit } from './search-console';
import { TOUR_CATALOG } from './tour';
import { site } from '@/config/site.config';

/** 구글에 등록됐는지 볼 화면 — 손님이 들어올 만한 한국어 화면들 */
const WATCHED = ['/ko', '/ko/faq', '/ko/about', ...TOUR_CATALOG.map((t) => `/ko/tours/${t.slug}`)];
const pathOf = (url: string) => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};

/** 여러 줄을 하나로 — 순위는 많이 보인 만큼 무게를 둔다 */
function sum(rows: Hit[]): Numbers {
  const impressions = rows.reduce((n, r) => n + r.impressions, 0);
  return { impressions, clicks: rows.reduce((n, r) => n + r.clicks, 0), position: impressions ? rows.reduce((n, r) => n + r.position * r.impressions, 0) / impressions : 0 };
}
function pairUp(now: Hit[], before: Hit[], name: (h: Hit) => string, page?: (h: Hit) => string): Row[] {
  const group = (rows: Hit[]) => rows.reduce((m, r) => m.set(name(r), [...(m.get(name(r)) ?? []), r]), new Map<string, Hit[]>());
  const [a, b] = [group(now), group(before)];
  return [...new Set([...a.keys(), ...b.keys()])]
    .map((k) => {
      const rows = a.get(k) ?? [];
      const top = [...rows].sort((x, y) => y.impressions - x.impressions)[0];
      return { name: k, ...(page && top ? { page: page(top) } : {}), now: rows.length ? sum(rows) : ZERO, before: b.has(k) ? sum(b.get(k)!) : ZERO };
    })
    .sort((x, y) => y.now.impressions - x.now.impressions);
}

async function load(key: GoogleKey, today: string): Promise<SearchData> {
  const token = await accessToken(key);
  const to = addDays(today, -3); // 서치콘솔 숫자는 이틀에서 사흘 늦다
  const from = addDays(to, -27);
  const [was, until] = [addDays(from, -28), addDays(from, -1)];
  const [days, pages, pagesBefore, queries, queriesBefore] = await Promise.all([
    searchHits(token, was, to, ['date']),
    searchHits(token, from, to, ['page']),
    searchHits(token, was, until, ['page']),
    searchHits(token, from, to, ['query', 'page']),
    searchHits(token, was, until, ['query', 'page'])
  ]);
  const listed = await Promise.all(
    WATCHED.map(async (path) => {
      try {
        const r = await inspect(token, `${site.url}${path}`);
        return { path, listed: r.listed, state: r.state, link: r.link };
      } catch {
        return null; // 이 화면만 모른다
      }
    })
  );
  const at = new Map(days.map((d) => [d.keys[0], d]));
  const part = (a: string, b: string) => sum(days.filter((d) => d.keys[0] >= a && d.keys[0] <= b));
  return {
    from, to, now: part(from, to), before: part(was, until),
    days: Array.from({ length: 56 }, (_, i) => addDays(was, i)).map((day) => ({ day, impressions: at.get(day)?.impressions ?? 0, clicks: at.get(day)?.clicks ?? 0 })),
    pages: pairUp(pages, pagesBefore, (h) => pathOf(h.keys[0])),
    queries: pairUp(queries, queriesBefore, (h) => h.keys[0], (h) => pathOf(h.keys[1] ?? '')),
    listed: listed.filter((x) => x !== null)
  };
}

const keep = unstable_cache(async (today: string) => {
  const key = await googleKey();
  if (!key) throw new Error('연결되지 않음');
  return load(key, today);
}, ['search-data'], { revalidate: 6 * 3600, tags: ['search-data'] });

/** linked: 연결됐는지 · data: 읽은 숫자(못 읽었으면 null과 이유) */
export async function readSearch(today: string): Promise<{ linked: boolean; data: SearchData | null; error?: string }> {
  if (practiceMode()) return { linked: true, data: pretend(today) };
  if (!(await googleKey().catch(() => null))) return { linked: false, data: null };
  try {
    return { linked: true, data: await keep(today) };
  } catch (e) {
    return { linked: true, data: null, error: e instanceof Error ? e.message : '서치콘솔을 읽지 못했어요.' };
  }
}

/** 연습판 숫자 — 모두 지어낸 것이다(실제 숫자를 공개 저장소에 적지 않는다). */
function pretend(today: string): SearchData {
  const to = addDays(today, -3);
  const from = addDays(to, -27);
  const days = Array.from({ length: 56 }, (_, i) => {
    const wave = Math.round(6 + i * 0.16 + 3 * Math.sin(i * 0.9) + 2 * Math.cos(i * 2.3));
    return { day: addDays(from, i - 28), impressions: Math.max(0, wave), clicks: i % 6 === 1 ? 1 : 0 };
  });
  const add = (list: typeof days): Numbers => ({ impressions: list.reduce((n, d) => n + d.impressions, 0), clicks: list.reduce((n, d) => n + d.clicks, 0), position: 11.4 });
  const row = (name: string, now: [number, number, number], before: [number, number, number], page?: string): Row => ({
    name, ...(page ? { page } : {}), now: { impressions: now[0], clicks: now[1], position: now[2] }, before: { impressions: before[0], clicks: before[1], position: before[2] }
  });
  return {
    pretend: true, from, to, now: add(days.slice(28)), before: add(days.slice(0, 28)), days,
    queries: [
      row('푸른동굴 스노클링 예약', [46, 1, 11.8], [31, 0, 15.2], '/ko/tours/blue-cave-snorkeling'),
      row('오키나와 한국인 다이빙', [38, 2, 7.1], [22, 1, 9.4], '/ko'),
      row('케라마 체험다이빙', [29, 0, 13.5], [12, 0, 18.9], '/ko/tours/kerama-dive'),
      row('오키니티', [21, 3, 1.4], [18, 2, 1.6], '/ko'),
      row('오키나와 배낚시', [12, 0, 22.3], [9, 0, 24.8], '/ko/tours/trial-fishing-4h')
    ],
    pages: [
      row('/ko/tours/blue-cave-snorkeling', [88, 1, 12.2], [61, 0, 14.9]),
      row('/ko', [74, 4, 6.3], [58, 3, 7.7]),
      row('/ko/tours/kerama-dive', [41, 0, 13.1], [20, 0, 18]),
      row('/ko/tours/trial-fishing-4h', [15, 0, 21.9], [10, 0, 24])
    ],
    listed: WATCHED.filter((p) => p !== '/ko/faq').map((path) => ({ path, listed: !/specialty|middle-yacht/.test(path), state: '', link: 'https://search.google.com/search-console' }))
  };
}
