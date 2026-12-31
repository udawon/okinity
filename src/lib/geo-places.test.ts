import { describe, expect, it } from 'vitest';
import type { GeoCheck } from './geo-checks';
import { joinPlaces, placesOf, siteOf, splitPlaces } from './geo-places';

const check = (competitors: string, p: Partial<GeoCheck> = {}): GeoCheck => ({
  id: Math.random().toString(), checkedOn: '2026-12-09', platform: 'ChatGPT', question: 'q1',
  mentioned: false, cited: false, recommended: false, createdAt: '', competitors, ...p
});

describe('siteOf — 예약 사이트와 글·영상 사이트', () => {
  it('이름으로도 주소로도 알아본다', () => {
    expect(siteOf('WAUG')).toMatchObject({ name: 'WAUG', kind: 'booking' });
    expect(siteOf('KKDAY')).toMatchObject({ name: 'KKday', kind: 'booking' });
    expect(siteOf('트립닷컴 오키나와 스노클링 가이드')).toMatchObject({ name: '트립닷컴', kind: 'booking' });
    expect(siteOf('Activity Japan 오키나와 스쿠버 다이빙 검색 페이지')).toMatchObject({ name: 'Activity Japan', kind: 'booking' });
    expect(siteOf('kr.trip.com')).toMatchObject({ name: '트립닷컴' });
    expect(siteOf('blog.naver.com')).toMatchObject({ name: '네이버 블로그', kind: 'post' });
    expect(siteOf('someone.tistory.com')).toMatchObject({ name: '티스토리', kind: 'post' });
  });
  it('다이빙샵은 사이트가 아니다', () => {
    for (const n of ['플레어다이브', '루나다이브 (Runandive)', 'Okinawa Diving Shop Pink Mermaid', 'mytrip.company.jp', 'Trip Okinawa']) expect(siteOf(n), n).toBeNull();
  });
});

describe('적은 칸 하나에 업체와 사이트를 함께 둔다', () => {
  it('주소 모양이면 사이트, 아니면 업체로 나눈다', () => {
    expect(splitPlaces('홍스타다이브 (차탄, 나하), 플레어다이브, klook.com, blog.naver.com')).toEqual({
      shops: ['홍스타다이브 (차탄, 나하)', '플레어다이브'],
      sites: ['klook.com', 'blog.naver.com']
    });
    expect(splitPlaces(undefined)).toEqual({ shops: [], sites: [] });
  });
  it('다시 합쳐도 그대로, 빈 것과 겹친 것은 뺀다', () => {
    const text = '홍스타다이브 (차탄, 나하), klook.com';
    const { shops, sites } = splitPlaces(text);
    expect(joinPlaces(shops, sites)).toBe(text);
    expect(joinPlaces([' 루나다이브 ', '', '루나다이브'], ['klook.com', 'klook.com'])).toBe('루나다이브, klook.com');
  });
});

describe('placesOf — AI가 우리 대신 고른 곳', () => {
  it('괄호 속 영문 이름을 다리 삼아 한글·영문 표기를 한 업체로 묶고, 한글 이름으로 보여 준다', () => {
    const { shops } = placesOf([
      check('luli okinawa, 플레어다이브 (온나손)'),
      check('플레어다이브(FLARE DIVE), 루리 오키나와(Luli Okinawa)', { question: 'q2', platform: '구글 AI 개요' }),
      check('FLARE DIVE', { question: 'q3' })
    ]);
    expect(shops.map((s) => [s.name, s.count])).toEqual([['플레어다이브', 3], ['루리 오키나와', 2]]);
    expect(shops[0]).toMatchObject({ questions: ['q1', 'q2', 'q3'], platforms: ['ChatGPT', '구글 AI 개요'] });
  });
  it('괄호 속 동네 이름으로는 묶지 않는다', () => {
    expect(placesOf([check('루나다이브 (차탄), OKiMATE (차탄)')]).shops.map((s) => s.name)).toEqual(['루나다이브', 'OKiMATE']);
  });
  it('뒤에 설명이 붙은 이름은 짧은 이름으로 묶는다', () => {
    const { shops } = placesOf([check('세루리안 블루 체험다이빙 투어 페이지'), check('세루리안 블루', { question: 'q2' })]);
    expect(shops.map((s) => [s.name, s.count])).toEqual([['세루리안 블루', 2]]);
  });
  it('이름이 비슷할 뿐인 곳은 따로 둔다', () => {
    expect(placesOf([check('Okinawablue, 오키나와블루다이브 (okinawabluedive)')]).shops).toHaveLength(2);
    expect(placesOf([check('오키나와 투어즈, 오키투어')]).shops).toHaveLength(2);
  });
  it('예약 사이트·글 사이트는 업체와 나누고, 업체 자기 홈페이지는 그 업체로 센다', () => {
    const { shops, sites } = placesOf([
      check('WAUG, 플레어다이브 (FLARE DIVE), klook.com'),
      check('www.flaredive.com, waug.com, unknown-shop.jp', { question: 'q2' })
    ]);
    expect(shops.map((s) => [s.name, s.count])).toEqual([['플레어다이브', 2]]);
    expect(sites.map((s) => [s.name, s.kind, s.count])).toEqual([['WAUG', 'booking', 2], ['클룩', 'booking', 1], ['unknown-shop.jp', 'other', 1]]);
  });
  it('같은 답에 두 번 적혀도 한 번으로 세고, 같은 질문을 다시 물은 것은 마지막 것만 본다', () => {
    expect(placesOf([check('루나다이브, 루나다이브 (Runandive)')]).shops[0].count).toBe(1);
    const again = placesOf([check('옛날샵', { checkedOn: '2026-11-09' }), check('새샵')]);
    expect(again.shops.map((s) => s.name)).toEqual(['새샵']);
  });
});
