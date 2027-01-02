import { describe, expect, it } from 'vitest';
import { STARTERS } from './faq-starters';
import { afterOf, exposureTasks, parseDone, withPast, type Done, type SearchData } from './exposure';

const today = '2027-02-10';
const n = (impressions: number, clicks = 0, position = 12) => ({ impressions, clicks, position });
const search = (over: Partial<SearchData> = {}): SearchData => ({
  from: '2027-01-11', to: '2027-02-07', now: n(100, 9), before: n(60, 4), days: [], listed: [], queries: [], pages: [], ...over
});
const faq = (count: number) => STARTERS.slice(0, count).map(({ question, ask, answer }) => ({ question, ask, answer, published: true, publishedOn: '2027-01-03' }));
const bio: Done = { id: 'bio', kind: 'bio', name: '', path: '', query: '', on: '2027-01-05', base: null };
const check = (on: string, question = '오키나와 체험다이빙 가격 얼마야?', mentioned = false) => ({ id: on + question, checkedOn: on, platform: 'ChatGPT' as const, question, mentioned, cited: false, recommended: false, createdAt: on });
const base: Parameters<typeof exposureTasks>[0] = { today, search: null, crawlers: [], faq: [], checks: [check('2027-02-01')], done: [], sources: [] };
const kinds = (x: Partial<typeof base>) => exposureTasks({ ...base, ...x }).map((t) => t.kind);

describe('지금 할 일 하나', () => {
  it('구글에 없는 화면이 있으면 그것이 먼저, 없으면 써 둔 답 올리기', () => {
    const s = search({ listed: [{ path: '/ko', listed: true, state: '', link: '' }, { path: '/ko/tours/a', listed: false, state: '발견됨', link: 'L' }, { path: '/ko/tours/b', listed: false, state: '', link: '' }] });
    const [first] = exposureTasks({ ...base, search: s });
    expect(first).toMatchObject({ kind: 'list', path: '/ko/tours/a', link: 'L', more: 1 });
    expect(kinds({})[0]).toBe('faq');
  });
  it('AI가 못 찾은 질문의 답이 써 있으면 그 답을 먼저 올리게 한다', () => {
    const q = STARTERS.find((s) => s.question !== s.ask)!;
    const [first] = exposureTasks({ ...base, checks: [check('2027-02-01', q.question)] });
    expect(first).toMatchObject({ kind: 'faq', question: q.question });
  });
  it('답이 넉넉히 올라가면 답 올리기는 뒤로 물러난다', () => {
    expect(kinds({ faq: faq(12), done: [bio] }).at(-1)).toBe('faq');
    expect(kinds({ faq: faq(STARTERS.length), done: [bio] })).not.toContain('faq');
  });
  it('알린 지 두 주가 안 된 화면은 다시 시키지 않는다', () => {
    const s = search({ listed: [{ path: '/ko/tours/a', listed: false, state: '', link: '' }] });
    const at = (on: string): Done => ({ id: 'x', kind: 'list', name: '', path: '/ko/tours/a', query: '', on, base: null });
    expect(kinds({ search: s, done: [at('2027-02-01')] })).not.toContain('list');
    expect(kinds({ search: s, done: [at('2027-01-20')] })).toContain('list');
  });
  it('소개란 링크는 이미 그 링크로 손님이 왔으면 시키지 않는다', () => {
    expect(kinds({})).toContain('bio');
    expect(kinds({ sources: ['instagram#c12'] })).not.toContain('bio');
    expect(kinds({ sources: ['instagram'] })).toContain('bio');
  });
  it('이달에 물어봤으면 물어보기를 시키지 않는다', () => {
    expect(kinds({})).not.toContain('check');
    expect(kinds({ checks: [check('2027-01-20')] })).toContain('check');
  });
  it('조금만 오르면 되는 말과, 보이는데 안 눌리는 화면을 고른다. 우리 이름으로 찾은 말은 뺀다', () => {
    const s = search({
      queries: [{ name: '오키니티', now: n(90, 2, 5), before: n(0) }, { name: '오키나와 스노클링', page: '/ko/tours/blue-cave-snorkeling', now: n(40, 1, 12), before: n(0) }, { name: '첫 화면', now: n(40, 1, 2), before: n(0) }],
      pages: [{ name: '/ko/tours/kerama-dive', now: n(80, 0, 9), before: n(0) }]
    });
    const t = exposureTasks({ ...base, search: s });
    expect(t.find((x) => x.kind === 'rank')).toMatchObject({ query: '오키나와 스노클링' });
    expect(t.find((x) => x.kind === 'click')).toMatchObject({ path: '/ko/tours/kerama-dive' });
  });
});

describe('끊긴 로봇', () => {
  const came = (bot: string) => Array.from({ length: 12 }, (_, i) => ({ day: `2027-01-${String(i + 5).padStart(2, '0')}`, bot, path: '/ko' }));
  it('하나만 뜸하면 맨 뒤, 여럿이 한꺼번에 끊기면 맨 앞', () => {
    expect(kinds({ crawlers: came('OAI-SearchBot') }).at(-1)).toBe('bot');
    const both = exposureTasks({ ...base, crawlers: [...came('OAI-SearchBot'), ...came('Googlebot')] });
    expect(both[0]).toMatchObject({ kind: 'bot', all: true });
  });
});

describe('하고 나서', () => {
  const run = (d: Partial<Done>, over = {}) => afterOf({ id: 'x', kind: 'list', name: '', path: '/ko/tours/a', query: '', on: '2027-02-01', base: null, ...d }, { today, search: null, crawlers: [], sources: [], ...over });
  it('등록 요청은 로봇이 읽어 간 날과 등록 여부로', () => {
    expect(run({}).state).toBe('기다리는 중');
    expect(run({ on: '2027-01-02' }).state).toBe('아직');
    const crawlers = [{ day: '2027-02-04', bot: 'Googlebot', path: '/ko/tours/a' }];
    expect(run({}, { crawlers })).toMatchObject({ state: '읽어 감', detail: '2월 1일에 알렸고, 구글 로봇이 2월 4일에 읽어 갔어요' });
    // 등록은 알리기 전부터 돼 있었을 수 있다 — 알린 덕분이라고 말하지 않는다
    const listed = run({}, { search: search({ listed: [{ path: '/ko/tours/a', listed: true, state: '', link: '' }] }) });
    expect(listed).toMatchObject({ state: '기다리는 중', tone: '' });
    expect(listed.detail).toContain('구글에 등록돼 있어요');
  });
  it('스무여드레가 지나기 전에는 견주지 않고, 지나면 전과 후를 나란히', () => {
    const d = { kind: 'rank' as const, query: '오키나와 스노클링', base: n(40, 1, 12) };
    const s = search({ queries: [{ name: '오키나와 스노클링', now: n(70, 5, 7.3), before: n(40, 1, 12) }] });
    expect(run({ ...d, on: '2027-01-20' }, { search: s }).detail).toContain('2월 17일부터');
    expect(run({ ...d, on: '2027-01-10' }, { search: s })).toEqual({ state: '나아짐', tone: 'good', detail: '12.0위 → 7.3위, 눌림 1번 → 5번' });
  });
  it('견줄 숫자가 없으면 모른다고 한다', () => {
    expect(run({ kind: 'click', on: '2027-01-02' }, { search: search() }).state).toBe('모름');
  });
  it('이 화면이 생기기 전에 알린 열두 화면도 이어서 본다', () => {
    expect(withPast([])).toHaveLength(12);
    expect(withPast([{ id: 'x', kind: 'list', name: '', path: '/ko', query: '', on: '2027-02-01', base: null }])).toHaveLength(12);
    expect(parseDone({ items: [{ id: 1 }, bio] })).toEqual([bio]);
  });
});
