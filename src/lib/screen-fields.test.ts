import { describe, expect, it } from 'vitest';
import { getAt, screenField, setAt } from './screen-fields';

describe('손님 화면의 이름표 → 고칠 칸', () => {
  it('홈 글과 사진', () => {
    expect(screenField('hero:title')).toMatchObject({ kind: 'text', key: 'hero', path: ['title'], lines: true });
    expect(screenField('hero:mediaUrl')).toMatchObject({ kind: 'photo', key: 'hero', video: true });
    expect(screenField('card:cards.diving.desc')).toMatchObject({ kind: 'text', key: 'home_tour_copy', path: ['cards', 'diving', 'desc'] });
    expect(screenField('belt:images.fishing')).toMatchObject({ kind: 'photo', key: 'home_tours', path: ['images', 'fishing'] });
    expect(screenField('assure:items.2.title')).toMatchObject({ kind: 'text', key: 'home_assurances', path: ['items', 2, 'title'] });
    expect(screenField('gallery:items.4.image')).toMatchObject({ kind: 'photo', key: 'gallery' });
    expect(screenField('moments:photos.turtle-below.url')).toMatchObject({ kind: 'photo', key: 'home_moments', path: ['photos', 'turtle-below', 'url'] });
  });
  it('투어는 짧은 글은 바로, 나머지는 그 구역의 양식으로', () => {
    expect(screenField('tour/kerama-dive:summary')).toMatchObject({ kind: 'text', key: 'tour:kerama-dive', path: ['summary'] });
    expect(screenField('tour/kerama-dive:images.2')).toMatchObject({ kind: 'photo', path: ['images', 2] });
    expect(screenField('tour/kerama-dive:#price')).toMatchObject({ kind: 'part', slug: 'kerama-dive', part: 'price' });
  });
  it('다른 곳에서 고치는 것은 그곳을 알려 준다', () => {
    expect(screenField('go:blog/b-1-a')).toMatchObject({ kind: 'go', href: '/admin/blog/b-1-a' });
    expect(screenField('go:reviews')).toMatchObject({ kind: 'go' });
    expect(screenField('go:times')).toMatchObject({ kind: 'go', href: '/admin/tour-times' });
    expect(screenField('go:photos')).toMatchObject({ kind: 'go', href: '/admin/tours' });
    expect(screenField('go:faq')).toMatchObject({ kind: 'go', href: '/admin/faq' });
  });
  it('비우면 처음 글이 아니라 사라지는 칸은 그렇게 말한다', () => {
    expect(screenField('hero:title')).toMatchObject({ note: expect.stringContaining('처음 글') });
    for (const id of ['hero:eyebrow', 'card:sectionIntro']) expect(screenField(id), id).toMatchObject({ note: expect.stringContaining('안 보여요') });
  });
  it('이름표에 없는 칸은 열지도 저장하지도 않는다', () => {
    for (const id of ['', 'hero:hideBadges', 'hero:__proto__', 'tour/없는투어:summary', 'tour/kerama-dive:published', 'tour/kerama-dive:pricePerPerson', 'inquiry_settlement:items', 'card:cards.nothing.title', 'moments:photos.nothing.url', 'gallery:items.-1.image', 'gallery:items.999.image', 'go:javascript'])
      expect(screenField(id), id).toBeNull();
  });
});

describe('한 칸만 바꾸기', () => {
  it('둘레는 그대로, 원본도 그대로', () => {
    const doc = { title: 'a', items: [{ title: 'x', desc: 'y' }], keep: { deep: 1 } };
    const next = setAt(doc, ['items', 0, 'title'], 'z');
    expect(next).toEqual({ title: 'a', items: [{ title: 'z', desc: 'y' }], keep: { deep: 1 } });
    expect(doc.items[0].title).toBe('x');
  });
  it('아직 없는 자리도 빈 구멍 없이 만든다', () => {
    expect(setAt({}, ['items', 2, 'title'], 'z')).toEqual({ items: [{}, {}, { title: 'z' }] });
    expect(setAt(null, ['cards', 'diving', 'desc'], 'd')).toEqual({ cards: { diving: { desc: 'd' } } });
  });
  it('읽기', () => {
    expect(getAt({ items: [{ title: 'x' }] }, ['items', 0, 'title'])).toBe('x');
    expect(getAt(null, ['items', 0])).toBeUndefined();
  });
});
