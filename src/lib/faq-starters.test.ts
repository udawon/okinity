import { describe, expect, it } from 'vitest';
import { unknownFacts } from './fact-guard';
import { askGuide, faqForTour, type FaqItem } from './faq';
import { STARTERS, staleBasis, starterOf, unreadStarters } from './faq-starters';
import { TOUR_CATALOG } from './tour';

const slugs = TOUR_CATALOG.map((t) => t.slug);
const posted = (question: string): FaqItem => ({ question, ask: question, answer: '답', published: true, publishedOn: '2026-12-30' });

describe('미리 써 둔 질문과 답', () => {
  it('답에는 사이트에 적힌 문장과 직접 들은 말에 없는 숫자·장소·약속이 하나도 없다', () => {
    for (const s of STARTERS) expect(unknownFacts(s.answer, ['오키니티', ...s.basis, ...(s.told ?? [])].join('\n')), s.ask).toEqual([]);
  });
  it('묻지 않은 금액을 말하지 않고, 픽업과 보험 이야기는 새로 만들지 않는다', () => {
    for (const s of STARTERS) expect(`${s.ask} ${s.answer}`, s.ask).not.toMatch(/\d\s?엔|픽업|보험/);
  });
  it('질문이 겹치지 않고, 가리키는 투어가 실제로 있으며, 근거가 있다', () => {
    expect(new Set(STARTERS.map((s) => s.question)).size).toBe(STARTERS.length);
    for (const s of STARTERS) {
      expect(s.tours.length, s.ask).toBeGreaterThan(0);
      for (const t of s.tours) expect(slugs).toContain(t);
      expect(askGuide(s.question)).toMatchObject({ ask: s.ask, tours: s.tours });
    }
    for (const s of STARTERS) expect(s.basis.length + (s.told?.length ?? 0), s.ask).toBeGreaterThan(0);
  });
  it('답은 폰에서 한눈에 읽히는 길이다', () => {
    for (const s of STARTERS) expect(s.answer.length, s.ask).toBeLessThanOrEqual(230);
  });
  it('손님이 볼 수 있는 투어마다 두 개 넘게 놓인다', () => {
    const all = STARTERS.map((s) => posted(s.question));
    for (const slug of slugs.filter((s) => !/yacht|specialty/.test(s))) expect(faqForTour(all, slug).length, slug).toBeGreaterThan(2);
  });
  it('저장한 적 없는 것만 읽을 거리로 남는다', () => {
    const [first, second] = STARTERS;
    expect(unreadStarters([posted(first.question)])[0]).toBe(second);
    expect(unreadStarters([{ ...posted(first.question), published: false }])[0]).toBe(second);
    expect(unreadStarters([])).toHaveLength(STARTERS.length);
  });
});

describe('사이트의 글이 바뀌면', () => {
  const s = STARTERS[0];
  it('근거로 삼은 문장이 사라진 것을 알아챈다 — 띄어쓰기와 줄바꿈은 따지지 않는다', () => {
    const site = s.basis.join('\n').replace(/ /g, '  ');
    expect(staleBasis(s, site)).toEqual([]);
    expect(staleBasis(s, site.replace(/\S+$/, ''))).toHaveLength(1);
  });
  it('질문으로 찾는다', () => {
    expect(starterOf(s.question)).toBe(s);
    expect(starterOf('없는 질문')).toBeUndefined();
  });
});
