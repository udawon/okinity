import { describe, expect, it } from 'vitest';
import { homeTextDoc, isSwipeHint, ownBackdropUrl } from './home-content';

describe('homeTextDoc — 언어별 홈 문구 문서', () => {
  const map = {
    home_assurances: { items: [{ title: '소수정예', desc: '' }] },
    'home_assurances:en': { items: [{ title: 'Small groups', desc: '' }] },
    hero: { title: '바다가 시작되는 곳' }
  };

  it('한국어는 기본 키', () => {
    expect(homeTextDoc(map, 'home_assurances', 'ko')).toEqual({ items: [{ title: '소수정예', desc: '' }] });
  });

  it('EN/JA 는 번역본 키', () => {
    expect(homeTextDoc(map, 'home_assurances', 'en')).toEqual({ items: [{ title: 'Small groups', desc: '' }] });
  });

  it('번역본이 없으면 한국어로 대신하지 않는다(EN/JA 홈에 한국어가 섞이지 않게 — 기본 번역 문구 사용)', () => {
    expect(homeTextDoc(map, 'home_assurances', 'ja')).toBeUndefined();
    expect(homeTextDoc(map, 'hero', 'en')).toBeUndefined();
  });
});

describe('isSwipeHint — 예전 가로 카드 안내 글 걸러내기', () => {
  it.each(['옆으로 넘겨서 투어를 살펴보세요', '손맛을 즐기든 — 옆으로 넘기며 골라보세요.', 'float on the surface — swipe to choose.', '横にスワイプして選んでください。'])(
    '%s',
    (s) => expect(isSwipeHint(s)).toBe(true)
  );
  it('운영자가 새로 쓴 소개 글은 그대로 보인다', () => {
    expect(isSwipeHint('원하는 바다를 골라보세요')).toBe(false);
  });
});

describe('ownBackdropUrl — 어드민이 직접 올린 첫 화면만', () => {
  it('직접 올린 파일', () => {
    expect(ownBackdropUrl(' https://x.supabase.co/a.mp4 ')).toBe('https://x.supabase.co/a.mp4');
  });
  it('사이트에 들어 있던 기본 영상·빈 값은 기본 바다', () => {
    expect(ownBackdropUrl('/videos/turtle-hero.mp4')).toBeUndefined();
    expect(ownBackdropUrl('')).toBeUndefined();
    expect(ownBackdropUrl(undefined)).toBeUndefined();
  });
});
