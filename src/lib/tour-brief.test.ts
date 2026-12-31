import { describe, expect, it } from 'vitest';
import { freePhotoCount, hasFreePhotos, sharedPhotoCount, tourBrief, type TourBrief } from './tour-brief';
import { emptyTourDetail, type TourDetail } from './tour';

const d = (v: Partial<TourDetail>): TourDetail => ({ ...emptyTourDetail(), published: true, ...v });

describe('tourBrief — 홈에 보일 무료 사진', () => {
  it('사진 장수만 내보내고 가격과 시간은 홈으로 내보내지 않는다', () => {
    const v = d({ included: '보트 승선료\n일반수중사진 10장', duration: '약 2시간', price: '13,000엔', priceMode: 'perPerson', pricePerPerson: 13000 });
    expect(tourBrief('blue-cave-dive', v)).toEqual({ slug: 'blue-cave-dive', open: true, photos: 10 });
  });
  it('비공개 투어는 아무것도 내보내지 않는다', () => {
    const v = d({ published: false, included: '수중사진 10장' });
    expect(tourBrief('fun-dive', v)).toEqual({ slug: 'fun-dive', open: false, photos: null });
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

describe('hasFreePhotos — 투어 상세의 "포함"', () => {
  it('장수를 적지 않아도 수중사진이 있으면 포함', () => {
    for (const s of ['일반 무료 수중사진 10장', '보트 승선료\n수중 사진 제공']) expect(hasFreePhotos(s)).toBe(true);
    for (const s of ['낚싯대 2장비\n미끼', '']) expect(hasFreePhotos(s)).toBe(false);
  });
});

describe('sharedPhotoCount — 투어 묶음의 무료 사진', () => {
  const b = (photos: number | null, open = true): TourBrief => ({ slug: 'x', open, photos });
  it('공개한 투어 모두에 들어 있을 때만, 가장 적은 장수로 말한다', () => {
    expect(sharedPhotoCount([b(10), b(15)])).toBe(10);
    expect(sharedPhotoCount([b(10), b(null)])).toBeNull();
    expect(sharedPhotoCount([b(10), b(null, false)])).toBe(10);
    expect(sharedPhotoCount([])).toBeNull();
  });
});
