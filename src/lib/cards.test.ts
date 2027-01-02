import { describe, expect, it } from 'vitest';
import type { BlogPost } from './blog';
import { cardCode, cardUrl, draftCards, eventCard, gist, infoCards, logCard, naverTitle, parseCards, pickLines, postText, tagNames, type Card } from './cards';
import type { SeaEvent } from './events';
import { STARTERS } from './faq-starters';

const post = (over: Partial<BlogPost> = {}, photos = 4): BlogPost => ({
  id: 'b-1', title: '261116 케라마 펀다이빙 투어', thumbnail: '', date: '2026-11-16', published: true, tourSlug: '', snsOk: true,
  blocks: [
    { type: 'text', value: '오늘은 치비시제도와 케라마제도에서 펀다이빙투어를 진행했습니다.\n\n날씨도 너무 좋았고 파도 또한 잔잔한 편이라 아주 쾌적하게 투어 할 수 있었어요\n시야는 20m 이상이었고 수온은 27도로 따듯했습니다.\n\n물때가 맞지않아서인지 아쉽게도 거북이는 찾아볼 수 없었어요\n대신 커다란 화이트팁 상어를 출수 직전에 만나 스릴있는 마지막투어를 즐길 수 있었습니다.' },
    ...Array.from({ length: photos }, (_, i) => ({ type: 'image' as const, url: `https://x/p${i}.webp`, caption: '' }))
  ],
  ...over
});
const faq = STARTERS.map(({ question, ask, answer }) => ({ question, ask, answer, published: true, publishedOn: '2026-12-30' }));
const event: SeaEvent = { id: 'eab12', title: '새해 첫 바다', benefit: '수중 사진 열 장 더', body: '', photo: '', from: '2027-01-05', to: '2027-01-31', showFrom: '2027-01-02', tours: ['kerama-dive'], off: { kind: 'person', amount: 1000 }, published: true };
const SITE = 'https://okinity.com';

describe('투어 기록 → 카드', () => {
  it('해시태그에는 그날의 장소와 종류만 — 펀다이빙에 체험다이빙을, 못 간 푸른동굴을 적지 않는다', () => {
    const hash = (title: string) => logCard(post({ title }), [])!.caption.split('\n\n').at(-1)!;
    const fun = hash('케라마 펀다이빙');
    expect(fun).toContain('#펀다이빙');
    expect(fun).toContain('#케라마');
    expect(fun).not.toContain('체험다이빙');
    const beach = hash('마에다비치 스노클링');
    expect(beach).toContain('#마에다비치');
    expect(beach).not.toContain('푸른동굴');
  });

  it('강사가 적은 문장만 그대로 얹고, 못 본 것이나 앞말이 있어야 통하는 문장은 얹지 않는다', () => {
    const c = logCard(post(), [])!;
    const lines = c.shots.map((s) => s.line).filter(Boolean);
    expect(lines).toContain('시야는 20m 이상이었고 수온은 27도로 따듯했습니다.');
    expect(lines.join()).not.toMatch(/거북이|대신|진행했습니다/);
    const text = (post().blocks[0] as { value: string }).value;
    for (const l of lines) expect(text).toContain(l);
  });
  it('표지는 날짜와 장소, 글 없는 기록이면 아무 말도 지어내지 않는다', () => {
    const c = logCard(post({ blocks: post().blocks.slice(1) }), [])!;
    expect(c.title).toBe('11월 16일, 케라마');
    expect(c.sub).toBe('펀다이빙');
    expect(c.shots.every((s) => !s.line)).toBe(true);
    expect(c.caption.split('\n\n')[0]).toBe('11월 16일, 케라마 펀다이빙.');
  });
  it('허락 표시가 없으면 얼굴이 안 보인다고 표시한 사진만 쓴다', () => {
    const p = post({ snsOk: false });
    expect(logCard(p, [])).toBeNull();
    expect(logCard(p, ['https://x/p1.webp', 'https://x/p3.webp'])!.shots.map((s) => s.url)).toEqual(['https://x/p1.webp', 'https://x/p3.webp']);
    const d = draftCards({ posts: [p], faq: [], events: [], saved: [], marks: [], today: '2027-01-02' });
    expect(d.drafts).toHaveLength(0);
    expect(d.waiting).toEqual([{ postId: 'b-1', title: '케라마 펀다이빙 투어', date: '2026-11-16', photos: 4, ok: 0 }]);
  });
  it('어디서 무엇을 했는지 알 수 없는 글과 비공개 글은 카드로 만들지 않는다', () => {
    const d = draftCards({ posts: [post({ title: '계류 로프 점검' }), post({ id: 'b-2', published: false })], faq: [], events: [], saved: [], marks: [], today: '2027-01-02' });
    expect(d.drafts).toHaveLength(0);
  });
  it('이미 올렸거나 건너뛴 카드는 다시 나오지 않고, 고쳐 둔 초안은 고친 대로 나온다', () => {
    const c = logCard(post(), [])!;
    const run = (saved: Card[]) => draftCards({ posts: [post()], faq: [], events: [], saved, marks: [], today: '2027-01-02' }).drafts;
    expect(run([{ ...c, state: 'approved' }])).toHaveLength(0);
    expect(run([{ ...c, state: 'skip' }])).toHaveLength(0);
    expect(run([{ ...c, title: '고친 제목' }])[0].title).toBe('고친 제목');
  });
});

describe('문장 고르기', () => {
  it('답은 문장을 자르지 않고 읽을 만큼만', () => {
    const a = '첫 문장이에요. 두 번째 문장은 조금 더 길게 적혀 있어요. 세 번째 문장까지 넣으면 한 장에서 편하게 읽기에는 너무 길어지니까 통째로 빠져야 하는 그런 긴 문장이에요.';
    expect(gist(a)).toBe('첫 문장이에요. 두 번째 문장은 조금 더 길게 적혀 있어요.');
  });
  it('긴 문장·추웠다는 말은 고르지 않는다', () => {
    expect(pickLines('수온은 26도였지만 조금 추웠습니다.\n바다거북이를 만났어요.', 2)).toEqual(['바다거북이를 만났어요.']);
  });
});

describe('여행 정보 카드', () => {
  const cards = infoCards(faq, ['a', 'b', 'c']);
  it('올려 둔 답만, 세 개 이상 모일 때 만든다', () => {
    expect(cards.length).toBeGreaterThanOrEqual(6);
    expect(JSON.stringify(cards)).not.toMatch(/할인|[0-9]엔/);
    expect(infoCards(faq.slice(0, 2), ['a'])).toEqual([]);
    expect(infoCards(faq.map((f) => ({ ...f, published: false })), ['a'])).toEqual([]);
  });
  it('카드의 모든 답은 올려 둔 답의 글자 그대로이고 한 장에서 읽힌다', () => {
    for (const c of cards)
      for (const s of c.shots.slice(1)) {
        const full = faq.find((f) => f.ask === s.head)!.answer;
        expect(full.startsWith(s.line)).toBe(true);
        expect(s.line.length).toBeLessThanOrEqual(130);
      }
  });
});

describe('행사 카드와 곳마다 다른 글', () => {
  it('행사 카드와 글에는 할인 금액이 없다', () => {
    const c = eventCard(event, ['a', 'b'])!;
    expect(JSON.stringify(c)).not.toMatch(/1,?000|할인|엔/);
    expect([c.title, c.sub]).toEqual(['수중 사진 열 장 더', '새해 첫 바다']); // 혜택이 먼저
    expect(eventCard({ ...event, photo: '/cdn/a.webp' }, ['https://x/a.webp', 'https://x/b.webp'])!.shots[1].url).toBe('https://x/b.webp');
    expect(c.shots[1].line).toBe('1월 5일부터 31일까지\n케라마 보트 체험다이빙에 오시는 분께');
  });
  it('주소마다 어디의 어느 카드인지 꼬리표가 붙고, 코드는 언제 만들어도 같다', () => {
    const c = logCard(post(), [])!;
    expect(c.code).toBe(cardCode('log', 'b-1'));
    expect(c.code).toMatch(/^[a-z0-9]{3,12}$/);
    expect(cardUrl(c, 'naver', SITE)).toBe(`${SITE}/ko/tours/fun-dive?from=naver-${c.code}`);
    expect(tagNames([c], [event])[c.code]).toBe('11월 16일, 케라마');
  });
  it('링크를 걸 수 있는 곳에는 주소를 넣고 "프로필 링크"라는 말은 뺀다', () => {
    const c = logCard(post(), [])!;
    for (const place of ['naver', 'kakao'] as const) {
      expect(postText(c, place, SITE)).toContain(`from=${place}-${c.code}`);
      expect(postText(c, place, SITE)).not.toContain('프로필 링크');
    }
    expect(postText(c, 'instagram', SITE)).toContain('프로필 링크');
    expect(naverTitle(c)).toBe('오키나와 11월 16일, 케라마 펀다이빙');
  });
  it('인스타그램 글자 수(2,200)를 넘지 않는다', () => {
    for (const c of infoCards(faq, ['a'])) expect(c.caption.length).toBeLessThanOrEqual(2200);
  });
  it('망가진 저장본은 건너뛴다', () => {
    expect(parseCards({ items: [logCard(post(), []), { code: '!' }] })).toHaveLength(1);
  });
});
