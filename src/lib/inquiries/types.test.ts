import { describe, expect, it } from 'vitest';
import { MEDICAL_MARKER, NewInquirySchema, joinMessage, splitMedical } from './types';

const base = { name: '홍길동', contact: '010-0000-0000' };

describe('NewInquirySchema — 예약 폼이 보낸 값', () => {
  it('인원 칸을 비우거나 값이 없으면 인원 미정으로 접수한다(접수 실패 금지)', () => {
    expect(NewInquirySchema.parse({ ...base, people: '' }).people).toBeUndefined();
    expect(NewInquirySchema.parse({ ...base, people: null }).people).toBeUndefined();
    expect(NewInquirySchema.parse({ ...base, people: '3' }).people).toBe(3);
  });

  it('범위 밖 인원은 거절한다', () => {
    expect(NewInquirySchema.safeParse({ ...base, people: '0' }).success).toBe(false);
    expect(NewInquirySchema.safeParse({ ...base, people: 51 }).success).toBe(false);
  });

  it('선택 칸이 없어 null 로 온 글 값은 비어 있는 것으로 본다', () => {
    const parsed = NewInquirySchema.parse({ ...base, time: null, date: '', product: null, message: null });
    expect(parsed.time).toBeUndefined();
    expect(parsed.date).toBeUndefined();
    expect(parsed.product).toBeUndefined();
    expect(parsed.message).toBeUndefined();
  });
});

describe('신청한 행사 — 예약에 어느 행사인지 남는다', () => {
  it('메디컬·행사·요청사항을 나누고 다시 합쳐도 그대로다', () => {
    const parts = { medicalChecked: true, event: '새해 첫 바다 — 수중 사진 더', eventId: 'e7k2m9a', request: '둘 다 처음이에요' };
    expect(splitMedical(joinMessage(parts))).toEqual(parts);
    expect(splitMedical(joinMessage({ ...parts, medicalChecked: false }))).toEqual({ ...parts, medicalChecked: false });
    expect(joinMessage(parts).startsWith(MEDICAL_MARKER)).toBe(true);
  });
  it('행사가 없던 예전 글은 그대로 읽힌다', () => {
    expect(splitMedical(`${MEDICAL_MARKER}\n안녕하세요`)).toEqual({ medicalChecked: true, event: '', eventId: '', request: '안녕하세요' });
    expect(splitMedical('사진 많이요')).toEqual({ medicalChecked: false, event: '', eventId: '', request: '사진 많이요' });
    expect(splitMedical(undefined)).toEqual({ medicalChecked: false, event: '', eventId: '', request: '' });
  });
  it('이름에 괄호나 줄바꿈이 있어도 한 줄로 남는다', () => {
    expect(splitMedical(joinMessage({ medicalChecked: false, event: '가을 [한정]\n행사', request: '' })).event).toBe('가을 한정 행사');
  });
});
