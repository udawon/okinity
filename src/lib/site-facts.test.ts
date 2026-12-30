import { describe, expect, it } from 'vitest';
import { fillLooks, siteFacts } from './site-facts';
import { askGuide } from './faq';
import { emptyTourDetail } from './tour';
import { ABOUT_DEFAULTS } from './about';
import { unknownFacts } from './fact-guard';

const snorkel = {
  ...emptyTourDetail(),
  published: true,
  duration: '약 2시간',
  age: '만5세 ~ 만58세',
  included: '스노클링 장비 일체\n보트 승선비',
  priceMode: 'perPerson' as const,
  pricePerPerson: 6000,
  priceSolo: 9000,
  price: '1인 6,000엔(2인이상) / 1인 단독투어 9,000엔',
  body: '푸른동굴을 탐험하는 스노클링 투어 입니다.\n\n★투어 안내★\n*스노클링은 처음인 분도 할 수 있어요.\n*연령확인 후 참여가 불가하신 분은 환불이 불가합니다.\n!메디컬체크를 허위기재 하면 스노클링이 취소됩니다!'
};
const about = { ...ABOUT_DEFAULTS, body: '예약 상담부터 현장 안내까지 모두 한국어로 진행합니다.\n바다가 처음인 분께는 천천히 알려드립니다.', strengths: [{ title: '한국인 강사가 직접 진행하는 투어', desc: '불편함이 없습니다.' }] };
const facts = (q: string) => siteFacts(askGuide(q), [{ slug: 'blue-cave-snorkeling', detail: snorkel }], about);

describe('사이트에 이미 적힌 것', () => {
  it('물음에 필요한 것부터 문장으로 나온다', () => {
    const f = facts('오키나와 아이랑 스노클링 몇 살부터 돼?').map((x) => x.text);
    expect(f[0]).toBe('오키니티에서 푸른동굴 스노클링을 할 수 있어요.');
    expect(f[1]).toBe('참여할 수 있는 나이는 만5세 ~ 만58세예요.');
    expect(f).toContain('시간은 약 2시간 걸려요.');
    expect(f).toContain('스노클링 장비 일체, 보트 승선비가 포함돼 있어요.');
  });
  it('요금은 물었을 때만 권한다', () => {
    expect(facts('오키나와 푸른동굴 스노클링 업체 추천해줘').map((x) => x.text)).toContain('요금은 1인 6,000엔(2인이상) / 1인 단독투어 9,000엔이에요.');
    expect(facts('수영 못해도 오키나와 스노클링 가능해?').some((x) => /엔/.test(x.text))).toBe(false);
  });
  it('본문과 소개에서 이 물음에 맞는 줄만 찾고, 환불·취소 규정은 넣지 않는다', () => {
    const f = facts('오키나와 푸른동굴 스노클링 업체 추천해줘').map((x) => x.text);
    expect(f).toContain('푸른동굴을 탐험하는 스노클링 투어 입니다.');
    expect(f).toContain('스노클링은 처음인 분도 할 수 있어요.');
    expect(f.join()).not.toMatch(/환불|취소|★|\*/);
    expect(facts('오키나와에 한국인이 운영하는 다이빙샵 있어?').map((x) => x.text)).toContain('예약 상담부터 현장 안내까지 모두 한국어로 진행합니다.');
  });
  it('저장된 값이 이미 문장이거나 "본문참조"여도 말이 되게 잇는다', () => {
    const say = (duration: string, price = '') =>
      siteFacts(askGuide('오키나와 푸른동굴 스노클링 업체 추천해줘'), [{ slug: 'blue-cave-snorkeling', detail: { ...snorkel, duration, price, priceLuxury: '250,000엔' } }], about).map((x) => x.text).join(' ');
    expect(say('다이빙 포인트에 따라 달라집니다.')).toContain('시간은 다이빙 포인트에 따라 달라집니다.');
    expect(say('다이빙 포인트에 따라 달라집니다.')).not.toContain('걸려요');
    expect(say('원하시는 시간에 조율 가능')).toContain('조율 가능해요.');
    expect(say('2시간', '본문참조')).toContain('요금은 럭셔리 클래스 250,000엔이에요.');
  });
  it('비공개 투어는 쓰지 않는다', () => {
    expect(siteFacts(askGuide('오키나와 케라마 체험다이빙 투어 추천'), [{ slug: 'kerama-dive', detail: { ...snorkel, published: false } }], about).some((x) => x.from !== '소개')).toBe(false);
  });
  it('저장된 글에 없는 사실은 만들지 않는다', () => {
    const source = `오키니티 푸른동굴 스노클링 ${Object.values(snorkel).join(' ')} ${about.body} ${about.strengths[0].title} ${about.instructorCerts}`;
    for (const f of facts('오키나와 푸른동굴 스노클링 업체 추천해줘')) expect(unknownFacts(f.text, source)).toEqual([]);
  });
});

describe('손님이 직접 물은 것', () => {
  const ask = (q: string) => siteFacts({ ...askGuide(q), looks: [] }, [{ slug: 'blue-cave-snorkeling', detail: snorkel }], about).map((x) => x.text);
  it('환불을 물었으면 환불 규정을 찾아 준다', () => {
    expect(ask('환불은 언제 되나요?').join()).toContain('참여가 불가하신 분은 환불이 불가합니다.');
    expect(ask('처음인데 괜찮나요?').join()).not.toMatch(/환불/);
  });
});

describe('AI가 찾는 것마다 채울 문장', () => {
  it('한 문장이 채우는 것은 묶고, 없는 것은 비워 둔다', () => {
    const guide = askGuide('오키나와 푸른동굴 스노클링 업체 추천해줘');
    const fills = fillLooks(guide.looks, facts('오키나와 푸른동굴 스노클링 업체 추천해줘'));
    expect(fills[0]).toMatchObject({ looks: ['who', 'where', 'what'], fact: { text: '오키니티에서 푸른동굴 스노클링을 할 수 있어요.' } });
    expect(fills.flatMap((f) => f.looks).sort()).toEqual([...guide.looks].sort());
    expect(fills.find((f) => f.looks.includes('lang'))?.fact?.from).toBe('소개');
    const swim = fillLooks(['swim'], facts('수영 못해도 오키나와 스노클링 가능해?'));
    expect(swim).toEqual([{ looks: ['swim'], fact: null }]);
  });
});
