import { describe, expect, it } from 'vitest';
import { mergeGeo, publicContent, seedPractice, withPractice } from './practice-state';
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
