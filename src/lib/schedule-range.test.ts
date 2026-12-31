import { describe, expect, it } from 'vitest';
import { dayRuns, firstBookableMonth, type ScheduleItem } from './schedule-range';

const blocked = (date: string, endDate?: string): ScheduleItem => ({ date, endDate, program: '휴무', status: 'blocked' }) as ScheduleItem;

describe('firstBookableMonth — 달력이 처음 열릴 달', () => {
  it('오늘 예약할 수 있으면 이달', () => {
    expect(firstBookableMonth('2026-12-26', [])).toBe('2026-12');
  });
  it('이달 남은 날이 모두 예약 불가면 다음 달', () => {
    expect(firstBookableMonth('2026-12-26', [blocked('2026-12-23', '2026-12-31')])).toBe('2027-01');
  });
  it('이달에 하루라도 남아 있으면 이달', () => {
    expect(firstBookableMonth('2026-12-26', [blocked('2026-12-26', '2026-12-30')])).toBe('2026-12');
  });
  it('투어·특별 일정은 막힌 날이 아니다', () => {
    const tour = { ...blocked('2026-12-26', '2026-12-31'), status: 'tour' } as ScheduleItem;
    expect(firstBookableMonth('2026-12-26', [tour])).toBe('2026-12');
  });
  it('1년 내내 막혀 있으면 이달에 머문다', () => {
    const items = [blocked('2026-12-01', '2027-11-30'), blocked('2027-12-01', '2028-11-29')];
    expect(firstBookableMonth('2026-12-26', items)).toBe('2026-12');
  });
});

describe('dayRuns — 달력 아래에 적는 날짜', () => {
  it('이어지는 날은 묶고 떨어진 날은 따로', () => {
    expect(dayRuns([3, 4, 5, 9])).toBe('3–5, 9');
    expect(dayRuns([1, 2, 30, 31])).toBe('1–2, 30–31');
    expect(dayRuns([7])).toBe('7');
    expect(dayRuns([])).toBe('');
  });
});
