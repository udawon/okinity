import { describe, expect, it } from 'vitest';
import { answerProgress, askGuide, faqForTour, liveFaq, missedQuestions, parseFaq, putFaq, rivalsOf, type FaqItem } from './faq';
import { GEO_QUESTIONS, type GeoCheck } from './geo-checks';
import { TOUR_CATALOG } from './tour';

const Q = '오키나와 케라마 체험다이빙 투어 추천';
const check = (p: Partial<GeoCheck>): GeoCheck => ({
  id: Math.random().toString(), checkedOn: '2026-12-09', platform: 'ChatGPT', question: Q,
  mentioned: false, cited: false, recommended: false, createdAt: '2026-12-09', ...p
});
const item = (p: Partial<FaqItem> = {}): FaqItem => ({ question: Q, ask: '물음', answer: '답', published: true, publishedOn: '2026-12-29', ...p });

describe('빠진 질문', () => {
  it('한 곳이라도 나온 질문은 빠진 것이 아니다', () => {
    const checks = [
      check({}), check({ platform: '구글 AI 개요' }),
      check({ question: '선상낚시', mentioned: true }), check({ question: '선상낚시', platform: '구글 AI 개요' })
    ];
    expect(missedQuestions(checks).map((m) => m.question)).toEqual([Q]);
    expect(missedQuestions(checks)[0]).toMatchObject({ month: '2026-12', asked: ['ChatGPT', '구글 AI 개요'] });
  });
  it('마지막 달만 본다 — 지난달에 나왔어도 이달에 빠지면 빠진 질문', () => {
    expect(missedQuestions([check({ mentioned: true, checkedOn: '2026-11-09' }), check({})])).toHaveLength(1);
    expect(missedQuestions([check({ checkedOn: '2026-11-09' }), check({ mentioned: true })])).toHaveLength(0);
  });
  it('띄어쓰기와 괄호가 달라도 같은 업체로 센다', () => {
    expect(
      rivalsOf([
        check({ competitors: 'DIVEIN OKINAWA, 오키나와블루다이브 (okinawabluedive)' }),
        check({ competitors: '홍스타다이브 (차탄, 나하), 오키나와 블루다이브' })
      ])
    ).toEqual(['오키나와블루다이브', 'DIVEIN OKINAWA', '홍스타다이브']);
  });
});

describe('답을 올린 뒤', () => {
  it('다음 기록 전에는 기다리는 중, 뒤에는 나왔는지 견준다', () => {
    const before = [check({}), check({ platform: '구글 AI 개요' })];
    expect(answerProgress(item(), before)).toEqual({ state: 'waiting', before: { asked: 2, mentioned: 0 }, after: null });
    const next = [...before, check({ checkedOn: '2027-01-08', mentioned: true }), check({ checkedOn: '2027-01-08', platform: '구글 AI 개요' })];
    expect(answerProgress(item(), next)).toMatchObject({ state: 'found', after: { asked: 2, mentioned: 1, month: '2027-01' } });
    expect(answerProgress(item(), [...before, check({ checkedOn: '2027-01-08' })]).state).toBe('still');
  });
  it('올린 날 기록은 아직 뒤가 아니다', () => {
    expect(answerProgress(item({ publishedOn: '2026-12-09' }), [check({ mentioned: true })]).state).toBe('waiting');
  });
  it('고쳐 올려도 처음 올린 날을 지키고, 내렸다 올리면 새로 센다', () => {
    const { publishedOn: _d, ...draft } = item();
    const first = putFaq([], draft, '2026-12-29');
    expect(putFaq(first, { ...draft, answer: '고침' }, '2027-01-05')[0]).toMatchObject({ answer: '고침', publishedOn: '2026-12-29' });
    const down = putFaq(first, { ...draft, published: false }, '2027-01-05');
    expect(down[0].publishedOn).toBe('');
    expect(putFaq(down, draft, '2027-02-01')[0].publishedOn).toBe('2027-02-01');
  });
});

describe('손님 화면', () => {
  it('올린 답만, 그 투어의 물음만', () => {
    const items = [item(), item({ question: '오키나와 아이랑 스노클링 몇 살부터 돼?', published: false })];
    expect(liveFaq(items)).toHaveLength(1);
    expect(faqForTour(items, 'kerama-dive')).toHaveLength(1);
    expect(faqForTour(items, 'blue-cave-snorkeling')).toHaveLength(0);
  });
  it('월 기록의 질문 열 개에 모두 안내가 있고, 가리키는 투어가 실제로 있다', () => {
    const slugs = TOUR_CATALOG.map((t) => t.slug);
    for (const q of GEO_QUESTIONS) {
      expect(askGuide(q).ask, q).not.toBe(q);
      for (const s of askGuide(q).tours) expect(slugs).toContain(s);
    }
  });
  it('잘못 저장된 항목은 건너뛴다', () => {
    expect(parseFaq({ items: [{ question: '' }, item(), 3] })).toHaveLength(1);
    expect(parseFaq(null)).toEqual([]);
  });
});
