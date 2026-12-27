import { describe, expect, it } from 'vitest';
import { barForLocale, NAV } from './nav.config';

describe('barForLocale — PC 메뉴 띠에 놓일 순서', () => {
  it('투어 5종류를 앞에, 하위 투어 14개를 빠짐없이 담는다', () => {
    const { tours } = barForLocale('ko');
    expect(tours.map((i) => i.key)).toEqual(['snorkeling', 'diving', 'padi', 'fishing', 'yacht']);
    expect(tours.flatMap((i) => i.children).length).toBe(14);
  });

  it('투어가 아닌 메뉴는 뒤쪽 "오키니티 소식"으로 모은다', () => {
    expect(barForLocale('ko').more.map((i) => i.key)).toEqual(['about', 'notice', 'blog']);
  });

  it('영어·일본어에는 한국어 전용 공지·블로그가 없다', () => {
    for (const l of ['en', 'ja']) expect(barForLocale(l).more.map((i) => i.key)).toEqual(['about']);
  });

  it('어느 메뉴도 잃어버리지 않는다', () => {
    const { tours, more } = barForLocale('ko');
    expect(tours.length + more.length).toBe(NAV.length);
  });
});
