import { describe, expect, it } from 'vitest';
import { categoryBrief, freePhotoCount, shortDuration, tourBrief, type TourBrief } from './tour-brief';
import { emptyTourDetail, type TourDetail } from './tour';

const d = (v: Partial<TourDetail>): TourDetail => ({ ...emptyTourDetail(), published: true, ...v });

describe('tourBrief — 홈에 보일 시간과 무료 사진', () => {
  it('사진 장수는 한국어 저장본에서, 시간은 그 언어 저장본에서 읽는다', () => {
    expect(tourBrief('blue-cave-dive', d({ included: '보트 승선료\n일반수중사진 10장', duration: '약 2시간' }), d({ duration: 'About 2 h' })))
      .toEqual({ slug: 'blue-cave-dive', open: true, duration: 'About 2 h', photos: 10 });
  });
  it('가격은 홈으로 내보내지 않는다', () => {
    const v = d({ price: '13,000엔', priceMode: 'perPerson', pricePerPerson: 13000 });
    expect(JSON.stringify(tourBrief('kerama-dive', v, v))).not.toContain('13');
  });
  it('비공개 투어는 아무것도 내보내지 않는다', () => {
    const v = d({ published: false, included: '수중사진 10장', duration: '2시간' });
    expect(tourBrief('fun-dive', v, v)).toEqual({ slug: 'fun-dive', open: false, duration: '', photos: null });
  });
});

describe('freePhotoCount — 포함 사항에 적힌 사진만 약속한다', () => {
  it('띄어쓰기가 달라도 읽는다', () => {
    expect(freePhotoCount('일반 무료 수중사진 10장')).toBe(10);
    expect(freePhotoCount('수중 사진15 장')).toBe(15);
  });
  it('사진이 없거나 장수를 적지 않았으면 null', () => {
    expect(freePhotoCount('낚싯대 2장비\n미끼')).toBeNull();
    expect(freePhotoCount('수중사진 제공')).toBeNull();
    expect(freePhotoCount('')).toBeNull();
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

describe('categoryBrief — 투어 묶음 한 줄', () => {
  const b = (duration: string, photos: number | null = null, open = true): TourBrief => ({ slug: 'x', open, duration, photos });
  it('소요 시간이 모두 같거나 하나면 그대로, 다르면 가장 짧은 것에 "부터"', () => {
    expect(categoryBrief([b('약 2시간')])).toMatchObject({ duration: '약 2시간', durationFrom: false });
    expect(categoryBrief([b('3일'), b('2일'), b('4일')])).toMatchObject({ duration: '2일', durationFrom: true });
    expect(categoryBrief([b('약 24시간'), b('4시간')])).toMatchObject({ duration: '4시간' });
  });
  it('사진은 공개한 투어 모두에 들어 있을 때만, 가장 적은 장수로 말한다', () => {
    expect(categoryBrief([b('', 10), b('', 15)]).photos).toBe(10);
    expect(categoryBrief([b('', 10), b('', null)]).photos).toBeNull();
    expect(categoryBrief([b('', 10), b('', null, false)]).photos).toBe(10);
    expect(categoryBrief([]).photos).toBeNull();
  });
});
