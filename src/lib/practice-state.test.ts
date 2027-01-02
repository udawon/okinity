import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import { parseEvents } from './events';
import { splitMedical } from './inquiries/types';
import { tagOf } from './traffic-source';
import { mergeGeo, publicContent, seedPractice, withPractice } from './practice-state';
import { faqForTour, parseFaq } from './faq';
import { unreadStarters } from './faq-starters';
import { parseProduct } from './inquiry-product';
import type { GeoCheck } from './geo-checks';

const seed = () => seedPractice('2026-12-29', new Date('2026-12-29T03:00:00Z'));

describe('연습판에 내보내는 실제 글', () => {
  const real = {
    inquiry_settlement: { items: { real: { confirmedDate: '2026-12-01' } } },
    tour_prices: { prices: { a: 1 } },
    blog: { items: [{ id: 'a', published: true }, { id: 'b', published: false }] },
    hero: { title: '실제 제목' }
  };
  it('정산·단가와 비공개 초안은 빠진다', () => {
    const out = publicContent(real);
    expect(out.inquiry_settlement).toBeUndefined();
    expect(out.tour_prices).toBeUndefined();
    expect((out.blog.items as { id: string }[]).map((p) => p.id)).toEqual(['a']);
    expect(out.hero).toEqual({ title: '실제 제목' });
  });
  it('연습으로 저장한 글만 실제 글 위에 덮인다(요청한 키만)', () => {
    const state = { ...seed(), content: { hero: { title: '연습 제목' }, about: { title: 'x' } } };
    expect(withPractice(real, state, ['hero']).hero).toEqual({ title: '연습 제목' });
    expect(withPractice(real, state, ['hero']).about).toBeUndefined();
    expect(withPractice(real, state, null).about).toEqual({ title: 'x' });
  });
});

describe('연습판의 자주 묻는 질문', () => {
  const state = { ...seed(), content: {} as Record<string, { items: unknown[] }> };
  it('아직 올린 답이 없으면 스노클링 화면에 놓일 답만 올려 둔 것으로 보인다 — 나머지는 읽고 올려 보게', () => {
    const faq = parseFaq(withPractice({}, state, ['faq']).faq);
    expect(faqForTour(faq, 'blue-cave-snorkeling').length).toBeGreaterThan(5);
    expect(unreadStarters(faq).length).toBeGreaterThan(5);
    expect(withPractice({}, state, ['hero']).faq).toBeUndefined();
  });
  it('실제로 올린 답이나 연습으로 저장한 답이 있으면 그것을 따른다', () => {
    const items = [{ question: 'a', ask: 'a', answer: 'b', published: true, publishedOn: '' }];
    expect(withPractice({ faq: { items } }, state, null).faq).toEqual({ items });
    expect(withPractice({}, { ...state, content: { faq: { items: [] } } }, null).faq).toEqual({ items: [] });
  });
});

describe('연습판의 예시 행사와 카드', () => {
  it('예시라고 밝히고, 가짜 손님의 예약과 이어진다', () => {
    const map = withPractice({}, seed(), null);
    const [e] = parseEvents(map.events);
    const [c] = parseCards(map.sns_cards);
    expect(e.title).toContain('예시');
    expect(c.sent.instagram).toBeTruthy();
    expect(seed().inquiries.some((q) => splitMedical(q.message).eventId === e.id)).toBe(true);
    expect(seed().inquiries.some((q) => tagOf(q) === c.code)).toBe(true);
  });
  it('실제로 올린 행사가 있으면 예시는 나오지 않는다', () => {
    expect(withPractice({ events: { items: [] } }, seed(), null).events).toEqual({ items: [] });
  });
});

describe('가짜 손님', () => {
  it('모두 지어낸 이름·연락처이고, 투어는 실제 목록에 있다', () => {
    for (const q of seed().inquiries) {
      expect(q.name).toMatch(/^연습 /);
      expect(q.contact).toMatch(/^010-0000-/);
      expect(q.email).toMatch(/@example\.com$/);
      expect(parseProduct(q.product).slug).not.toBe('');
    }
  });
  it('답할 문의와, 어제 다녀온 투어가 하나씩 있다', () => {
    const { inquiries } = seed();
    expect(inquiries.filter((q) => q.status === 'tentative')).toHaveLength(1);
    expect(inquiries.some((q) => q.date === '2026-12-28' && q.status === 'confirmed')).toBe(true);
  });
});

describe('AI 답변 기록', () => {
  const check = (checkedOn: string, platform: string, mentioned: boolean): GeoCheck => ({
    id: `${checkedOn}${platform}`, checkedOn, platform, question: 'q', mentioned, cited: false, recommended: false, createdAt: checkedOn
  });
  it('연습 기록은 같은 날짜·플랫폼의 실제 기록만 덮는다', () => {
    const state = { ...seed(), geo: { '2026-12-09|ChatGPT': [check('2026-12-09', 'ChatGPT', true)] } };
    const out = mergeGeo([check('2026-12-09', 'ChatGPT', false), check('2026-12-09', '구글 AI 개요', false)], state);
    expect(out).toHaveLength(2);
    expect(out.find((c) => c.platform === 'ChatGPT')?.mentioned).toBe(true);
  });
});
