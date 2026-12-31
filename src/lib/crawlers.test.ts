import { describe, expect, it } from 'vitest';
import { answerBots, crawlerOf, crawlerPath, lastReads, summarizeCrawlers, type CrawlerRow } from './crawlers';

describe('crawlerOf — 크롤러 이름(AI·검색)', () => {
  it('AI 크롤러는 용도까지 구분(학습 vs 검색 vs 사용자 요청)', () => {
    expect(crawlerOf('Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)')).toEqual({ name: 'GPTBot', kind: 'ai' });
    expect(crawlerOf('Mozilla/5.0 (compatible; OAI-SearchBot/1.0)')).toEqual({ name: 'OAI-SearchBot', kind: 'ai' });
    expect(crawlerOf('Mozilla/5.0 AppleWebKit/537.36 (compatible; ChatGPT-User/1.0)')).toEqual({ name: 'ChatGPT-User', kind: 'ai' });
    expect(crawlerOf('Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)')).toEqual({ name: 'ClaudeBot', kind: 'ai' });
    expect(crawlerOf('Mozilla/5.0 (compatible; PerplexityBot/1.0)')).toEqual({ name: 'PerplexityBot', kind: 'ai' });
  });
  it('검색엔진', () => {
    expect(crawlerOf('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toEqual({ name: 'Googlebot', kind: 'search' });
    expect(crawlerOf('Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)')).toEqual({ name: 'Yeti(네이버)', kind: 'search' });
    expect(crawlerOf('Mozilla/5.0 (compatible; bingbot/2.0)')).toEqual({ name: 'Bingbot', kind: 'search' });
  });
  it('사람·모르는 봇은 기록하지 않음', () => {
    expect(crawlerOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1')).toBeNull();
    expect(crawlerOf('curl/8.0')).toBeNull();
    expect(crawlerOf('')).toBeNull();
  });
});

describe('crawlerPath — 저장할 주소(쿼리 제외·길이 제한)', () => {
  it('경로만', () => {
    expect(crawlerPath('/ko/tours/blue-cave-dive')).toBe('/ko/tours/blue-cave-dive');
    expect(crawlerPath('/ko/blog/' + 'x'.repeat(300))).toHaveLength(200);
  });
});

describe('summarizeCrawlers — 봇별 방문 요약', () => {
  it('AI 먼저, 같은 종류는 페이지 수 많은 순. 다녀간 날·마지막 날·많이 본 주소', () => {
    const s = summarizeCrawlers([
      { day: '2026-11-17', bot: 'Googlebot', path: '/ko' },
      { day: '2026-11-17', bot: 'Googlebot', path: '/ko/about' },
      { day: '2026-11-18', bot: 'Googlebot', path: '/ko' },
      { day: '2026-11-16', bot: 'GPTBot', path: '/ko/blog/a' },
      { day: '2026-11-18', bot: 'GPTBot', path: '/ko/blog/a' },
      { day: '2026-11-18', bot: 'GPTBot', path: '/en' }
    ]);
    expect(s.map((b) => b.bot)).toEqual(['GPTBot', 'Googlebot']);
    expect(s[0]).toEqual({
      bot: 'GPTBot',
      kind: 'ai',
      days: 2,
      hits: 3,
      lastDay: '2026-11-18',
      topPaths: ['/ko/blog/a', '/en']
    });
    expect(s[1].kind).toBe('search');
  });
});

describe('answerBots — AI 네 곳의 검색 로봇이 지금도 오는지', () => {
  const visits = (bot: string, days: string[], path = '/ko') => days.map((day) => ({ day, bot, path }));
  const state = (rows: CrawlerRow[], ai: string) => answerBots(rows, '2026-12-31').find((b) => b.ai === ai);
  it('오다가 이레 넘게 안 오면 끊긴 것', () => {
    const rows = visits('OAI-SearchBot', ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
    expect(state(rows, 'ChatGPT')).toMatchObject({ state: 'stopped', lastDay: '2026-12-17', gap: 14 });
  });
  it('꾸준히 오면 괜찮고, 엿새까지는 기다린다', () => {
    const rows = visits('Googlebot', ['2026-12-20', '2026-12-22', '2026-12-24', '2026-12-25']);
    expect(state(rows, '구글 AI 개요')).toMatchObject({ state: 'ok', gap: 6 });
  });
  it('한 달에 사흘도 안 오면 드문 것, 한 번도 안 왔으면 없는 것', () => {
    expect(state(visits('Yeti(네이버)', ['2026-12-29', '2026-12-30']), '네이버 AI 브리핑')?.state).toBe('rare');
    expect(state([], '네이버 AI 브리핑')).toMatchObject({ state: 'never', lastDay: '' });
  });
  it('학습용 로봇이 와도 검색에 나오는 것과는 다르다', () => {
    expect(state(visits('ClaudeBot', ['2026-12-29', '2026-12-30', '2026-12-31']), 'Claude')?.state).toBe('never');
  });
});

describe('lastReads — 글마다 마지막으로 읽어 간 날', () => {
  it('로봇별 가장 늦은 날만, 정한 날 뒤의 것만', () => {
    const rows = [
      { day: '2026-12-10', bot: 'OAI-SearchBot', path: '/ko/faq' },
      { day: '2026-12-20', bot: 'OAI-SearchBot', path: '/ko/faq' },
      { day: '2026-12-21', bot: 'Googlebot', path: '/ko/blog/a' },
      { day: '2026-12-22', bot: 'GPTBot', path: '/ko/faq' }
    ];
    expect(lastReads(rows, ['/ko/faq'])).toEqual({ ChatGPT: '2026-12-20' });
    expect(lastReads(rows, ['/ko/faq', '/ko/blog/a'])).toEqual({ ChatGPT: '2026-12-20', '구글 AI 개요': '2026-12-21' });
    expect(lastReads(rows, ['/ko/faq'], '2026-12-20')).toEqual({});
  });
});
