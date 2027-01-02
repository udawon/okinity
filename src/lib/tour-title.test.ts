import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import ja from '../../messages/ja.json';
import ko from '../../messages/ko.json';
import { TOUR_CATALOG } from './tour';
import { hideFromSearch, tourTitleKey } from './tour-title';

const says = { ko, en, ja };
const region = { ko: '오키나와', en: 'Okinawa', ja: '沖縄' };

describe('검색에 보이는 투어 제목 — 처음 찾는 손님은 지역 이름으로 찾는다', () => {
  it.each(['ko', 'en', 'ja'] as const)('%s: 모든 투어 제목에 지역과 투어 이름이 들어간다', (l) => {
    for (const { slug } of TOUR_CATALOG) {
      const title = says[l].tourDetail[tourTitleKey(slug)];
      expect(title.startsWith(region[l]), slug).toBe(true);
      expect(title, slug).toContain('{name}');
    }
  });
  it('요트는 이름("럭셔리 클래스 투어")만으로 무엇인지 몰라 요트라고 밝힌다', () => {
    expect(ko.tourDetail[tourTitleKey('luxury-yacht-cruise')]).toBe('오키나와 프라이빗 요트 {name}');
    expect(ko.tourDetail[tourTitleKey('fun-dive')]).toBe('오키나와 {name}');
  });
});

describe('준비 중인 투어는 검색에서 뺀다', () => {
  it('비공개면 빼고, 공개면 둔다', () => {
    expect(hideFromSearch({ published: false, storeRead: true })).toBe(true);
    expect(hideFromSearch({ published: true, storeRead: true })).toBe(false);
  });
  it('저장소를 못 읽었을 때는 빼지 않는다 — 잠깐의 장애로 투어가 구글에서 사라지지 않게', () => {
    expect(hideFromSearch({ published: false, storeRead: false })).toBe(false);
  });
});
