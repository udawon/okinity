import { describe, expect, it } from 'vitest';
import { categoryBrief, shortDuration, tourBrief } from './tour-brief';
import { emptyTourDetail, type TourDetail } from './tour';

const d = (v: Partial<TourDetail>): TourDetail => ({ ...emptyTourDetail(), published: true, ...v });
const opt = (name: string, price: number | null) => ({
  key: name, name, description: '', pricePerPerson: price, minPeople: null, maxPeople: null
});
const brief = (slug: string, v: Partial<TourDetail>) => tourBrief(slug, d(v), d(v));

describe('tourBrief — 홈에 보일 가격', () => {
  it('옵션이 있으면 가장 싼 옵션 "부터"', () => {
    expect(brief('blue-cave-snorkeling', { options: [opt('프라이빗', 8000), opt('일반', 6000), opt('단독', 9000)] }))
      .toMatchObject({ price: 6000, from: true });
  });
  it('1인 요금과 단독 요금이 다르면 "부터"', () => {
    expect(brief('kerama-dive', { priceMode: 'perPerson', pricePerPerson: 13000, priceSolo: 16000 }))
      .toMatchObject({ price: 13000, from: true });
  });
  it('글로 적은 가격은 첫 금액을 쓰고, 물결표·"부터"가 있으면 "부터"', () => {
    expect(brief('fun-dive', { price: '1인 24,000엔~ (2회 다이빙 기준)' })).toMatchObject({ price: 24000, from: true });
    expect(brief('ow-course', { price: '105,000엔 (3일차 보트다이빙 승선료 포함)' })).toMatchObject({ price: 105000, from: false });
  });
  it('낚시는 두 클래스 가운데 가장 싼 금액부터(본문참조 같은 글은 무시)', () => {
    expect(brief('trial-fishing-4h', { price: '본문참조', priceMiddle: '130,000~150,000 엔', priceLuxury: '250,000엔' }))
      .toMatchObject({ price: 130000, from: true });
  });
  it('금액이 없거나 가격 문의면 숫자를 지어내지 않는다', () => {
    expect(brief('luxury-yacht-cruise', { price: '문의' }).price).toBeNull();
    expect(brief('overnight-fishing', { priceMiddle: '문의', priceLuxury: '문의' }).price).toBeNull();
    expect(brief('fun-dive', { priceMode: 'inquiry', price: '24,000엔' }).price).toBeNull();
  });
  it('비공개 투어는 가격·시간을 내보내지 않는다', () => {
    const v = d({ published: false, price: '10,000엔', duration: '2시간' });
    expect(tourBrief('fun-dive', v, v)).toMatchObject({ price: null, duration: '', age: '' });
  });
});

describe('shortDuration — 한 줄에 들어갈 소요 시간만', () => {
  it('짧으면 그대로, 괄호 설명은 떼고, 문장은 버린다', () => {
    expect(shortDuration('약 2시간')).toBe('약 2시간');
    expect(shortDuration('약 24시간(포인트에 따라 달라질 수 있습니다.)')).toBe('약 24시간');
    expect(shortDuration('다이빙 포인트에 따라 달라집니다.')).toBe('');
    expect(shortDuration('原則 2時間')).toBe('原則 2時間');
  });
});

describe('categoryBrief — 투어 줄의 대표 가격', () => {
  const b = (slug: string, price: number | null, from = false, duration = '') => ({ slug, price, from, duration, age: '' });
  it('가장 싼 투어 가격, 여러 개면 "부터"', () => {
    expect(categoryBrief([b('a', 105000), b('b', 85000), b('c', null)])).toMatchObject({ price: 85000, from: true });
  });
  it('하나뿐이고 고정 가격이면 "부터"를 붙이지 않는다', () => {
    expect(categoryBrief([b('a', 8000)])).toMatchObject({ price: 8000, from: false });
  });
  it('모두 문의면 숫자 없음', () => expect(categoryBrief([b('a', null)]).price).toBeNull());
  it('소요 시간이 모두 같거나 하나면 그대로, 다르면 가장 짧은 것에 "부터"', () => {
    expect(categoryBrief([b('a', 1, false, '약 2시간')])).toMatchObject({ duration: '약 2시간', durationFrom: false });
    expect(categoryBrief([b('a', 1, false, '3일'), b('b', 1, false, '2일'), b('c', 1, false, '4일')]))
      .toMatchObject({ duration: '2일', durationFrom: true });
    expect(categoryBrief([b('a', 1, false, '약 24시간'), b('b', 1, false, '4시간')])).toMatchObject({ duration: '4시간' });
  });
});
