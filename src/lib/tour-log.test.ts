import { describe, expect, it } from 'vitest';
import { LOG_MET, LOG_PLACES, LOG_SIGHTS, LOG_WAVES, emptyLog, logPost, logSource, logText, logTitle, sentPhotos, type TourLog } from './tour-log';
import { unknownFacts } from './fact-guard';
import { postTourSlug } from './blog';

const log = (p: Partial<TourLog>): TourLog => ({ ...emptyLog('2026-12-28', 'blue-cave-snorkeling'), ...p });

describe('고른 것만으로 짠 글', () => {
  it('다 고르면 한 문단이 되고, 적은 말은 그대로 붙는다', () => {
    const l = log({ places: ['마에다비치'], wave: '잔잔했어요', sight: 15, temp: 24, met: ['거북이', '산호'], words: '아이가 제일 신났어요!' });
    expect(logTitle(l)).toBe('마에다비치 스노클링');
    expect(logText(l)).toBe(
      '2026년 12월 28일, 마에다비치에서 푸른동굴 스노클링을 진행했어요. 파도는 잔잔했고, 시야는 15m쯤이었고, 수온은 24도였어요. 이날 거북이와 산호를 만났어요.\n\n아이가 제일 신났어요!'
    );
  });
  it('투어 이름에 이미 있는 곳은 두 번 말하지 않는다', () => {
    expect(logText(log({ places: ['푸른동굴'] }))).toBe('2026년 12월 28일, 푸른동굴 스노클링을 진행했어요.');
    expect(logText(log({ places: ['푸른동굴', '마에다비치'] }))).toContain('푸른동굴과 마에다비치에서 푸른동굴 스노클링을');
  });
  it('고르지 않은 것은 말하지 않는다', () => {
    expect(logText(log({}))).toBe('2026년 12월 28일 푸른동굴 스노클링 기록이에요.');
    expect(logText(log({ wave: '조금 있었어요' }))).toContain('파도는 조금 있었어요.');
    expect(logText(log({ wave: '높았어요', met: ['니모'] }))).toContain('파도는 높았어요. 이날 니모를 만났어요.');
  });
  it('어떻게 골라도 고르지 않은 사실이 없다', () => {
    for (const wave of ['', ...LOG_WAVES] as const)
      for (const sight of [null, ...LOG_SIGHTS])
        for (const met of [[], [LOG_MET[0]], [...LOG_MET]])
          for (const places of [[], [LOG_PLACES[1]], [...LOG_PLACES]]) {
            const l = log({ wave, sight, met, places });
            const picked = `2026 12 28 푸른동굴 ${wave && `파도 ${wave}`} ${sight ? `시야 ${sight}` : ''} ${met.join(' ')} ${places.join(' ')}`;
            expect(unknownFacts(logSource(l), picked)).toEqual([]);
          }
  });
});

describe('올릴 글', () => {
  it('투어가 이어지고, 첫 사진이 대표가 된다', () => {
    const l = log({ photos: [{ kind: 'video', url: 'v.mp4', poster: 'p.webp' }, { kind: 'image', url: 'a.webp' }] });
    const post = logPost('b-1-a', l, logTitle(l), logText(l), true);
    expect(postTourSlug(post)).toBe('blue-cave-snorkeling');
    expect(post).toMatchObject({ id: 'b-1-a', date: '2026-12-28', published: true, thumbnail: 'a.webp' });
    expect(post.blocks.map((b) => b.type)).toEqual(['text', 'video', 'image']);
  });
});

describe('sentPhotos — 올리는 중에 "올리기"를 눌러도 사진이 빠지지 않는다', () => {
  const shot = (key: string, url = '', kind: 'image' | 'video' = 'image') => ({ key, url, kind });
  it('기다리는 사이에 올라간 사진도 고른 순서대로 싣는다', () => {
    const sent = new Map([['b', { url: '/b.webp' }], ['c', { url: '/c.mp4', poster: '/c.webp' }]]);
    expect(sentPhotos([shot('a', '/a.webp'), shot('b'), shot('c', '', 'video')], sent)).toEqual([
      { url: '/a.webp', kind: 'image' },
      { url: '/b.webp', kind: 'image' },
      { url: '/c.mp4', poster: '/c.webp', kind: 'video' }
    ]);
  });
  it('끝내 못 올린 사진은 빈자리로 싣지 않는다', () => {
    expect(sentPhotos([shot('a'), shot('b', '/b.webp')], new Map())).toEqual([{ url: '/b.webp', kind: 'image' }]);
  });
});
