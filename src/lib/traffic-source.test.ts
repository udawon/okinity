import { describe, expect, it } from 'vitest';
import {
  classifySource,
  isAiSource,
  normalizeSourceId,
  sourceLabel,
  sourceSummary,
  splitSource,
  bySite,
  tagOf,
  taggedUrl,
  summarizeInquirySources
} from './traffic-source';

const SITE = 'okinity.com';

describe('classifySource — 유입처 분류', () => {
  it('AI 답변의 링크(utm_source)가 referrer 보다 우선', () => {
    expect(classifySource({ url: 'https://okinity.com/ko?utm_source=chatgpt.com', referrer: '', host: SITE })).toBe('chatgpt');
    expect(classifySource({ url: 'https://okinity.com/ko?utm_source=perplexity', host: SITE })).toBe('perplexity');
  });

  it('구글 지도(비즈니스 프로필의 웹사이트 주소)에서 온 손님은 구글 검색과 따로 센다', () => {
    const r = (url: string) => classifySource({ url, referrer: 'https://www.google.com/', host: SITE });
    expect(r('https://okinity.com/ko?utm_source=google-maps')).toBe('googlemaps');
    expect(r('https://okinity.com/ja?utm_source=Google_Maps')).toBe('googlemaps');
    expect(r('https://okinity.com/ko')).toBe('google');
    expect(normalizeSourceId('googlemaps')).toBe('googlemaps');
    expect(sourceLabel('googlemaps')).toBe('구글 지도');
  });

  it('referrer 사이트 이름으로', () => {
    const r = (referrer: string) => classifySource({ referrer, url: 'https://okinity.com/ko', host: SITE });
    expect(r('https://chatgpt.com/')).toBe('chatgpt');
    expect(r('https://claude.ai/chat/abc')).toBe('claude');
    expect(r('https://www.perplexity.ai/search?q=x')).toBe('perplexity');
    expect(r('https://gemini.google.com/app')).toBe('gemini');
    expect(r('https://www.google.co.kr/')).toBe('google');
    expect(r('https://m.search.naver.com/search.naver?query=x')).toBe('naver');
    expect(r('https://blog.naver.com/someone/1')).toBe('naver');
    expect(r('https://l.instagram.com/')).toBe('instagram');
    expect(r('https://pf.kakao.com/_GLkxlX')).toBe('kakao');
    expect(r('https://www.youtube.com/')).toBe('youtube');
  });

  it('우리 사이트에서 온 이동은 내부, 모르는 사이트는 사이트 이름만(주소 전체 저장 안 함)', () => {
    expect(classifySource({ referrer: 'https://okinity.com/ko/about', host: SITE })).toBe('internal');
    expect(classifySource({ referrer: 'https://www.okinity.com/ko', host: SITE })).toBe('internal');
    expect(classifySource({ referrer: 'https://travel.example.co.kr/post/123?x=1', host: SITE })).toBe(
      'other:travel.example.co.kr'
    );
  });

  it('referrer 가 없으면 앱 안 브라우저(UA)로, 그것도 아니면 직접 방문', () => {
    expect(classifySource({ referrer: '', ua: 'Mozilla/5.0 ... KAKAOTALK 10.4.5', host: SITE })).toBe('kakao');
    expect(classifySource({ referrer: '', ua: 'Mozilla/5.0 ... Instagram 300.0', host: SITE })).toBe('instagram');
    expect(classifySource({ referrer: '', ua: 'Mozilla/5.0 (iPhone) Safari/604.1', host: SITE })).toBe('direct');
    expect(classifySource({ referrer: 'not a url', host: SITE })).toBe('direct');
  });
});

describe('isAiSource · sourceLabel', () => {
  it('AI 유입 구분', () => {
    expect(['chatgpt', 'claude', 'perplexity', 'gemini', 'copilot'].every(isAiSource)).toBe(true);
    expect(isAiSource('google')).toBe(false);
    expect(isAiSource('other:chatgpt.com.evil')).toBe(false);
  });
  it('어드민 표시 이름', () => {
    expect(sourceLabel('chatgpt')).toBe('ChatGPT');
    expect(sourceLabel('naver')).toBe('네이버');
    expect(sourceLabel('direct')).toBe('직접 방문');
    expect(sourceLabel('other:travel.example.co.kr')).toBe('travel.example.co.kr');
  });
});

describe('normalizeSourceId — 브라우저가 보낸 값 검증', () => {
  it('아는 값·other:사이트이름만 통과', () => {
    expect(normalizeSourceId('chatgpt')).toBe('chatgpt');
    expect(normalizeSourceId('other:travel.example.co.kr')).toBe('other:travel.example.co.kr');
    expect(normalizeSourceId('other:<script>')).toBeNull();
    expect(normalizeSourceId('hacker')).toBeNull();
    expect(normalizeSourceId(3)).toBeNull();
    expect(normalizeSourceId('other:' + 'a'.repeat(200))).toBeNull();
  });
});

describe('sourceSummary — 예약 문의의 유입 표시', () => {
  it('처음·마지막이 다르면 둘 다, 같으면 하나, 없으면 빈 값', () => {
    expect(sourceSummary({ sourceFirst: 'chatgpt', sourceLast: 'naver' })).toBe('처음 ChatGPT · 마지막 네이버');
    expect(sourceSummary({ sourceFirst: 'instagram', sourceLast: 'instagram' })).toBe('인스타그램');
    expect(sourceSummary({ sourceLast: 'naver' })).toBe('네이버');
    expect(sourceSummary({})).toBe('');
  });
});

describe('summarizeInquirySources — 예약 문의 유입', () => {
  it('처음 유입처별 수, AI 가 처음이나 마지막인 문의', () => {
    const s = summarizeInquirySources([
      { id: 'a', sourceFirst: 'chatgpt', sourceLast: 'naver' },
      { id: 'b', sourceFirst: 'naver', sourceLast: 'claude' },
      { id: 'c', sourceFirst: 'naver', sourceLast: 'naver' },
      { id: 'd' }
    ]);
    expect(s.total).toBe(4);
    expect(s.tracked).toBe(3);
    expect(s.ai.map((i) => i.id)).toEqual(['a', 'b']);
    expect(s.byFirst).toEqual([
      { source: 'naver', count: 2 },
      { source: 'chatgpt', count: 1 }
    ]);
  });
});

describe('게시물 꼬리표 — 어느 글을 보고 왔는지', () => {
  const at = (url: string, referrer = '') => classifySource({ url, referrer, host: SITE });
  it('꼬리표가 붙은 주소로 들어오면 사이트와 게시물이 함께 남는다', () => {
    expect(at('https://okinity.com/ko/tours/kerama-dive?from=instagram-c7k2', 'https://okinity.com/ko/sns')).toBe('instagram#c7k2');
    expect(at('https://okinity.com/ko/sns?from=tiktok')).toBe('tiktok');
    expect(splitSource('instagram#c7k2')).toEqual({ site: 'instagram', tag: 'c7k2' });
    expect(taggedUrl('https://okinity.com/ko/tours/kerama-dive', 'naver', 'c7k2')).toBe('https://okinity.com/ko/tours/kerama-dive?from=naver-c7k2');
  });
  it('모르는 이름이나 이상한 값은 꼬리표로 치지 않는다', () => {
    expect(at('https://okinity.com/ko?from=evil-abcd')).toBe('direct');
    expect(at('https://okinity.com/ko?from=instagram-<b>x', 'https://l.instagram.com/')).toBe('instagram');
    expect(normalizeSourceId('instagram#c7k2')).toBe('instagram#c7k2');
    expect(normalizeSourceId('evil#c7k2')).toBeNull();
    expect(normalizeSourceId('instagram#<b>')).toBeNull();
  });
  it('게시물 이름을 알면 이름으로, 지워졌으면 그렇다고 말한다', () => {
    const q = { sourceFirst: 'google', sourceLast: 'instagram#c7k2' };
    expect(sourceSummary(q, { c7k2: '8월 4일, 푸른동굴' })).toBe('처음 구글 · 마지막 인스타그램 “8월 4일, 푸른동굴”');
    expect(sourceSummary({ sourceFirst: 'instagram#c7k2', sourceLast: 'instagram#c7k2' })).toBe('인스타그램 “지운 게시물”');
    expect(tagOf(q)).toBe('c7k2');
    expect(tagOf({ sourceFirst: 'google' })).toBe('');
  });
  it('모을 때는 꼬리표를 떼고 사이트별로', () => {
    expect(bySite([{ source: 'instagram#a11', count: 2 }, { source: 'google', count: 3 }, { source: 'instagram', count: 2 }])).toEqual([
      { source: 'instagram', count: 4 },
      { source: 'google', count: 3 }
    ]);
    expect(summarizeInquirySources([{ sourceFirst: 'instagram#a11' }, { sourceFirst: 'instagram' }]).byFirst).toEqual([{ source: 'instagram', count: 2 }]);
  });
});
