import { describe, expect, it } from 'vitest';
import { bookedEvent, eventForBooking, eventForTour, eventLine, eventProblem, eventState, liveEvents, offText, offYen, parseEvents, periodText, putEvent, type SeaEvent } from './events';

const base: SeaEvent = {
  id: 'eab12', title: '새해 첫 바다', benefit: '수중 사진 열 장 더', body: '', photo: '', from: '2027-01-10', to: '2027-01-31',
  showFrom: '2027-01-05', tours: [], off: { kind: 'none', amount: 0 }, published: true
};

describe('예약에 붙는 행사 — 서버가 다시 확인한다', () => {
  const ask = (over = {}) => bookedEvent([base], { id: 'eab12', slug: 'fun-dive', date: '2027-01-20', today: '2027-01-12', ...over })?.id;
  it('열려 있고 투어와 날짜가 맞을 때만 붙는다', () => {
    expect(ask()).toBe('eab12');
    expect(ask({ id: 'ezzzz' })).toBeUndefined();
    expect(ask({ date: '2027-02-03' })).toBeUndefined();
    expect(ask({ today: '2027-01-04' })).toBeUndefined();
    expect(bookedEvent([{ ...base, tours: ['kerama-dive'] }], { id: 'eab12', slug: 'fun-dive', today: '2027-01-12' })).toBeUndefined();
    expect(bookedEvent([{ ...base, published: false }], { id: 'eab12', slug: 'fun-dive', today: '2027-01-12' })).toBeUndefined();
  });
  it('화면을 열어 둔 사이 자정이 지나 끝난 행사는 하루까지 받는다', () => {
    expect(ask({ date: undefined, today: '2027-02-01' })).toBe('eab12');
    expect(ask({ date: undefined, today: '2027-02-02' })).toBeUndefined();
  });
});

describe('시즌 행사', () => {
  it('정한 기간에만 떠오르고, 끝나면 스스로 사라진다', () => {
    expect(eventState(base, '2027-01-04')).toBe('soon');
    expect(eventState(base, '2027-01-05')).toBe('live');
    expect(eventState(base, '2027-01-31')).toBe('live');
    expect(eventState(base, '2027-02-01')).toBe('over');
    expect(eventState({ ...base, published: false }, '2027-01-10')).toBe('draft');
    expect(liveEvents([base, { ...base, id: 'eab13', to: '2027-01-20' }], '2027-01-10').map((e) => e.id)).toEqual(['eab13', 'eab12']);
  });
  it('투어를 콕 집은 행사가 모든 투어 행사보다 먼저고, 날짜가 벗어나면 붙지 않는다', () => {
    const mine = { ...base, id: 'eab13', tours: ['kerama-dive'] };
    expect(eventForTour([base, mine], 'kerama-dive')?.id).toBe('eab13');
    expect(eventForTour([mine], 'fun-dive')).toBeUndefined();
    expect(eventForBooking([base], 'fun-dive', '2027-01-09')).toBeUndefined();
    expect(eventForBooking([base], 'fun-dive', '2027-01-31')?.id).toBe('eab12');
    expect(eventForBooking([base], 'fun-dive')?.id).toBe('eab12');
    expect(eventForBooking([base], '')).toBeUndefined();
  });
  it('할인은 사람·팀·비율로, 합계보다 많이 빼지 않는다', () => {
    expect(offYen({ kind: 'person', amount: 1000 }, 3, 27000)).toBe(3000);
    expect(offYen({ kind: 'team', amount: 5000 }, 3, null)).toBe(5000);
    expect(offYen({ kind: 'percent', amount: 10 }, 3, 27000)).toBe(2700);
    expect(offYen({ kind: 'percent', amount: 10 }, 3, null)).toBeNull();
    expect(offYen({ kind: 'person', amount: 9000 }, 3, 20000)).toBe(20000);
    expect(offText({ kind: 'person', amount: 1000 })).toBe('한 분마다 1,000엔 할인');
    expect(offText({ kind: 'none', amount: 0 })).toBe('');
  });
  it('예약에 남는 줄은 강사가 그대로 읽고 받을 수 있다', () => {
    expect(eventLine({ ...base, off: { kind: 'person', amount: 1000 } })).toBe('새해 첫 바다 — 수중 사진 열 장 더, 한 분마다 1,000엔 할인');
  });
  it('기간을 사람 말로', () => {
    expect(periodText('2027-01-02', '2027-01-31')).toBe('1월 2일부터 31일까지');
    expect(periodText('2026-12-20', '2027-01-05')).toBe('12월 20일부터 1월 5일까지');
    expect(periodText('2027-01-02', '2027-01-02')).toBe('1월 2일');
  });
  it('거꾸로 된 기간·지난 기간·빈 할인은 올리기 전에 말해 준다', () => {
    expect(eventProblem({ ...base, from: '2027-02-01' }, '2027-01-02')).toContain('빨라요');
    expect(eventProblem(base, '2027-02-02')).toContain('지난');
    expect(eventProblem({ ...base, off: { kind: 'percent', amount: 0 } }, '2027-01-02')).toContain('금액');
    expect(eventProblem(base, '2027-01-02')).toBeNull();
  });
  it('망가진 항목은 건너뛰고, 같은 행사는 고쳐 쓴다', () => {
    expect(parseEvents({ items: [base, { id: 'x' }, { ...base, from: '2027-03-01' }] })).toHaveLength(1);
    expect(parseEvents(null)).toEqual([]);
    expect(putEvent([base], { ...base, title: '새 이름' })).toHaveLength(1);
    expect(putEvent([base], { ...base, id: 'enew1' })[0].id).toBe('enew1');
  });
});
