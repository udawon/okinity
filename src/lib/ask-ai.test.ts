import { describe, expect, it } from 'vitest';
import { askRequest, groundLines, isDated, maskPrivate, readAnswer, type GroundLine } from './ask-ai';
import { emptyTourDetail, type TourDetail } from './tour';

const d = (v: Partial<TourDetail>): TourDetail => ({ ...emptyTourDetail(), published: true, ...v });
const SHARED = '*기상 상황이 좋지 않거나 비가 오는 경우에도 파도가 높지 않다면 투어에는 전혀 지장이 없습니다.';
const ground = () =>
  groundLines({
    tours: [
      {
        slug: 'blue-cave-snorkeling',
        times: ['09:00', '11:30'],
        detail: d({
          duration: '약 2시간',
          price: '1인 6,000엔',
          age: '만5세 ~ 만58세',
          included: '스노클링 장비 일체\n보트 승선비',
          steps: [{ name: '포인트로 보트이동', time: '약 7분' }],
          body: `★투어 안내★\n*1인 6,000엔이며 단독참여시 +3,000엔이 추가됩니다.\n${SHARED}\n*여행자 보험이 있습니다.\n집합->이동->해산`
        })
      },
      { slug: 'kerama-dive', times: [], detail: d({ duration: '종일(약7시간)', body: SHARED }) },
      { slug: 'fun-dive', times: [], detail: d({ published: false, duration: '비밀' }) }
    ],
    notes: [
      { text: '한국인 강사가 직접 진행합니다.' },
      { text: 'YANMMAR EX-46\n최대 승선 인원 : 14명', tours: ['trial-fishing-4h'], label: '미들 클래스 배' }
    ],
    faq: [{ ask: '카메라를 가져가도 되나요?', answer: '네, 쓰실 수 있어요.', tours: ['blue-cave-snorkeling'] }]
  });
const find = (lines: GroundLine[], part: string) => lines.find((l) => l.text.includes(part));

describe('groundLines — AI가 읽을 글', () => {
  it('투어의 사실을 한 줄에 하나씩, 어느 투어인지 붙여서', () => {
    const g = ground();
    expect(find(g, '약 2시간')).toMatchObject({ tours: ['푸른동굴 스노클링'], text: '소요 시간: 약 2시간' });
    expect(find(g, '09:00')?.text).toBe('출발 시간: 09:00, 11:30');
    expect(find(g, '약 7분')?.text).toContain('포인트로 보트이동');
    expect(find(g, '한국인 강사')?.tours).toEqual([]);
    expect(find(g, '쓰실 수 있어요')?.text).toContain('카메라를 가져가도 되나요?');
    expect(g.map((l) => l.id)).toEqual(g.map((_, i) => i + 1));
  });
  it('배 이야기는 어느 투어의 무엇인지 붙여 한 줄로', () => {
    expect(find(ground(), '14명')).toMatchObject({ tours: ['4시간 체험낚시'], text: '미들 클래스 배: YANMMAR EX-46, 최대 승선 인원 : 14명' });
  });
  it('때가 지난 공지는 가려낸다', () => {
    expect(isDated('강풍으로 10일, 11일의 모든 투어가 중지됩니다.')).toBe(true);
    expect(isDated('8월5일부터 9일까지 모든 투어가 중지됩니다.')).toBe(true);
    expect(isDated('예약금은 당일, 또는 최대 2일 이내로 환불됩니다.')).toBe(false);
  });
  it('금액과 보험 이야기, 비공개 투어는 읽히지 않는다', () => {
    const all = ground().map((l) => l.text).join('\n');
    expect(all).not.toMatch(/\d\s?엔|보험|비밀/);
  });
  it('여러 투어에 똑같이 적힌 줄은 한 번만', () => {
    const same = ground().filter((l) => l.text.includes('기상 상황'));
    expect(same).toHaveLength(1);
    expect(same[0].tours).toEqual(['푸른동굴 스노클링', '케라마 보트 체험다이빙']);
  });
});

describe('readAnswer — 적힌 줄로 확인된 답만 보인다', () => {
  const lines: GroundLine[] = [
    { id: 1, tours: ['푸른동굴 스노클링'], text: '참가 연령: 만5세 ~ 만58세' },
    { id: 2, tours: ['푸른동굴 보트 체험다이빙'], text: '참가 연령: 만10세 ~ 만55세' }
  ];
  const reply = (v: object, stop_reason = 'end_turn') => ({
    stop_reason,
    content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(v) }]
  });
  it('고른 줄에 있는 사실이면 그대로', () => {
    const answer = '푸른동굴 스노클링은 만 5세부터 만 58세까지 참여할 수 있어요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), lines, '몇 살부터 돼요?')).toBe(answer);
  });
  it('손님이 말한 나이를 되말하는 것은 괜찮다', () => {
    const answer = '만 5세부터라 4살은 참여할 수 없어요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), lines, '4살도 돼요?')).toBe(answer);
  });
  it('손님이 말한 시간이 아니라고 답할 수 있다', () => {
    const times: GroundLine[] = [{ id: 1, tours: ['푸른동굴 스노클링'], text: '출발 시간: 09:00, 11:30, 14:00' }];
    const answer = '푸른동굴 스노클링은 오후 3시에 시작하지 않아요. 출발 시간은 09:00, 11:30, 14:00이에요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), times, '오후 3시에 하는 거 있어요?')).toBe(answer);
    expect(readAnswer(reply({ lines: [1], answer: '예약금은 없어요.', handoff: false }), times, '3시요. 예약금 있어요?')).toBeNull();
  });
  it('뒤에 붙인 말만 근거가 없으면 앞의 확인된 말까지만', () => {
    const answer = '푸른동굴 스노클링은 만 5세부터 참여할 수 있어요. 보트로 약 7분 가요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), lines, '')).toBe('푸른동굴 스노클링은 만 5세부터 참여할 수 있어요.');
  });
  it('그럴듯하게 덧붙인 말은 뗀다', () => {
    const answer = '푸른동굴 스노클링은 만 5세부터 참여할 수 있어요. 정확히 어떤 어종이 잡힐지는 날마다 다를 수 있어요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), lines, '')).toBe('푸른동굴 스노클링은 만 5세부터 참여할 수 있어요.');
  });
  it('떼어 낼 말이 조건이나 주의면 통째로 버린다', () => {
    const answer = '만 5세부터 참여할 수 있어요. 다만 3세는 보호자가 필요해요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), lines, '')).toBeNull();
  });
  it('약속하지 않는다는 말은 약속이 아니다', () => {
    const fish: GroundLine[] = [{ id: 1, tours: ['8시간 빅게임 트롤링'], text: '타겟 어종은 마구로, 가쯔오 등 입니다.' }];
    const answer = '참치(마구로)를 노리는 투어예요. 꼭 잡는다고 보장할 수는 없어요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), fish, '참치 잡혀요?')).toBe(answer);
  });
  it('한국어로 진행한다고 적혀 있으면 일본어를 못해도 된다고 말할 수 있다', () => {
    const ko: GroundLine[] = [{ id: 1, tours: [], text: '현장 안내까지 모두 한국어로 진행합니다.' }];
    const answer = '네, 일본어를 못하셔도 괜찮아요. 모두 한국어로 진행해요.';
    expect(readAnswer(reply({ lines: [1], answer, handoff: false }), ko, '일본어 못해도 돼요?')).toBe(answer);
    expect(readAnswer(reply({ lines: [1], answer: '네, 영어로도 진행해요.', handoff: false }), lines, '영어 돼요?')).toBeNull();
  });
  it.each([
    ['고른 줄에 없는 숫자', { lines: [1], answer: '만 3세부터 참여할 수 있어요.', handoff: false }],
    ['다른 투어 줄의 숫자', { lines: [2], answer: '푸른동굴 스노클링은 만 5세부터예요.', handoff: false }],
    ['없는 약속', { lines: [1], answer: '만 5세부터 무료로 참여할 수 있어요.', handoff: false }],
    ['고른 줄이 없음', { lines: [], answer: '참여할 수 있어요.', handoff: false }],
    ['없는 줄 번호', { lines: [99], answer: '참여할 수 있어요.', handoff: false }],
    ['모르겠다고 함', { lines: [1], answer: '', handoff: true }],
    ['금액', { lines: [1], answer: '만 5세부터고 요금은 5엔이에요.', handoff: false }],
    ['보험', { lines: [1], answer: '만 5세부터 보험이 돼요.', handoff: false }]
  ])('%s → 보이지 않는다', (_, v) => {
    expect(readAnswer(reply(v), lines, '몇 살부터 돼요?')).toBeNull();
  });
  it('다른 투어 줄을 보고 이 투어 이야기처럼 말하면 버린다', () => {
    const v = { lines: [2], answer: '만 10세부터 참여할 수 있어요.', handoff: false };
    expect(readAnswer(reply(v), lines, '몇 살부터 돼요?', '푸른동굴 스노클링')).toBeNull();
    expect(readAnswer(reply(v), lines, '몇 살부터 돼요?', '푸른동굴 보트 체험다이빙')).toBe(v.answer);
    expect(readAnswer(reply({ ...v, answer: '푸른동굴 스노클링은 만 10세부터예요.' }), lines, '몇 살부터 돼요?')).toBeNull();
  });
  it('거절되거나 잘리거나 형식이 깨진 답은 쓰지 않는다', () => {
    const ok = { lines: [1], answer: '만 5세부터 참여할 수 있어요.', handoff: false };
    for (const stop of ['refusal', 'max_tokens', 'schema_enforcement_failed']) expect(readAnswer(reply(ok, stop), lines, '')).toBeNull();
    expect(readAnswer({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"lines":[1' }] }, lines, '')).toBeNull();
    expect(readAnswer(null, lines, '')).toBeNull();
  });
});

describe('askRequest', () => {
  const r = askRequest({ question: '몇 살부터?', tour: '푸른동굴 스노클링', before: ['배 타요?'] }, ground());
  it('가벼운 모델에, 읽힐 글은 다시 쓰는 자리에, 물음은 따로', () => {
    expect(r.model).toBe('claude-haiku-5-5');
    expect(r.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(r.system[0].text).toContain('약 2시간');
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0].content).toContain('몇 살부터?');
    expect(r.messages[0].content).toContain('배 타요?');
    expect(r.system[0].text).not.toContain('몇 살부터?');
  });
});

describe('maskPrivate — 연락처는 AI에게 보내지 않는다', () => {
  it('전화번호와 메일만 가리고 날짜와 나이는 둔다', () => {
    expect(maskPrivate('010-1234-5678로 전화 주세요 a.b@c.com')).toBe('(연락처)로 전화 주세요 (연락처)');
    expect(maskPrivate('+81 90 1234 5678')).toBe('(연락처)');
    expect(maskPrivate('2027-01-05에 5살, 58세 가요')).toBe('2027-01-05에 5살, 58세 가요');
  });
});
