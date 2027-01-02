import { z } from 'zod';

// 가예약(고객 신청·미확정) → 확정 → 완료 / 취소
export const INQUIRY_STATUSES = ['tentative', 'confirmed', 'done', 'canceled'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

/**
 * 메디컬 체크 완료 표식 — 예약 폼이 메시지(요청사항) 앞에 붙이고, 어드민은 이를 떼어내 별도로 표시한다.
 * (DB 컬럼 추가 없이 메디컬 완료 여부를 보관·복원하기 위한 약속된 접두사)
 */
export const MEDICAL_MARKER = '[메디컬 체크 완료 · 전 항목 확인]';

/** 어느 행사로 신청했는지 — 서버가 그날 열린 행사를 확인해 붙이는 한 줄. 끝의 번호로 행사 이름을 고쳐도 이어진다. 손님이 적은 같은 모양의 글은 떼어 낸다. */
const EVENT_LINE = /^\[행사: ([^\]\n]{1,120}?)(?: #(e[a-z0-9]{4,11}))?\][ \t]*(?:\n|$)/;
const oneLine = (v: string) => v.replace(/[\[\]\s]+/g, ' ').trim().slice(0, 105);

export type MessageParts = { medicalChecked: boolean; /** 신청한 행사(사람이 읽는 글) */ event: string; eventId: string; request: string };

/** 저장된 메시지를 나눈다 → 메디컬 완료 여부, 신청한 행사, 순수 요청사항. */
export function splitMedical(message?: string): MessageParts {
  let m = (message ?? '').trim();
  const medicalChecked = m.startsWith(MEDICAL_MARKER);
  if (medicalChecked) m = m.slice(MEDICAL_MARKER.length).trim();
  const hit = EVENT_LINE.exec(m);
  return { medicalChecked, event: hit?.[1] ?? '', eventId: hit?.[2] ?? '', request: hit ? m.replace(EVENT_LINE, '').trim() : m };
}

/** 나눈 것을 저장하는 모양으로 되돌린다(splitMedical 의 반대). */
export function joinMessage({ medicalChecked, event, eventId, request }: { medicalChecked: boolean; event?: string; eventId?: string; request: string }): string {
  return [medicalChecked ? MEDICAL_MARKER : '', event ? `[행사: ${oneLine(event)}${eventId ? ` #${eventId}` : ''}]` : '', request.trim()].filter(Boolean).join('\n');
}

/** 폼이 비워 보낸 값('' · null)은 입력하지 않은 것으로 — 선택 칸을 비워도 접수가 실패하지 않게. */
const blankToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);
const optionalText = (max: number) => z.preprocess(blankToUndefined, z.string().max(max).optional());

/** 폼에서 받는 입력 (검증용). API 라우트와 store가 공유. */
export const NewInquirySchema = z.object({
  product: optionalText(100),
  date: optionalText(40),
  /** 희망 시간대(오전·오후·종일 등). 방문자 입력. */
  time: optionalText(40),
  /** 인원 — 칸을 비우면 인원 미정(운영자가 연락해 확인). */
  people: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).optional()),
  name: z.string().min(1).max(100),
  /** 이메일 — 확정/변경/취소 안내 수신용. 고객 예약 폼에서는 필수(required)로 강제.
   *  스키마는 레거시(이메일 없는 기존 문의)의 어드민 수정·이동을 깨지 않도록 빈 값/미입력 허용. */
  email: z.string().email().max(200).optional().or(z.literal('')),
  /** 전화·카카오톡·라인 등 즉시 연락 수단. */
  contact: z.string().min(1).max(200),
  message: optionalText(2000)
});
export type NewInquiry = z.infer<typeof NewInquirySchema>;

/** 유입처(lib/traffic-source id) — 처음 들어온 경로(30일 기억)·문의 직전 경로. 예약 폼이 보내고 수정 화면은 건드리지 않는다. */
export type InquirySource = { sourceFirst?: string; sourceLast?: string };

export interface Inquiry extends NewInquiry, InquirySource {
  id: string;
  createdAt: string; // ISO
  status: InquiryStatus;
  /** 운영자 내부 메모(통화 결과·특이사항). 고객에게 노출되지 않음. */
  note?: string;
  /** 어디서 왔는지 사람 말로(게시물 이름까지) — 화면이 그릴 때 붙이고 저장하지 않는다. */
  via?: string;
  /** 운영자가 배정한 실제 시각(HH:MM). 방문자 희망 time과 별개. 운영 보드 타임라인 배치용. */
  scheduledTime?: string;
}

/** 저장소 어댑터 인터페이스. JSON/Postgres가 동일 계약을 구현한다. */
export interface InquiryStore {
  create(input: NewInquiry, source?: InquirySource): Promise<Inquiry>;
  list(): Promise<Inquiry[]>;
  updateStatus(id: string, status: InquiryStatus): Promise<boolean>;
  updateNote(id: string, note: string): Promise<boolean>;
  /** 운영자 배정 시각(HH:MM) 설정. 빈 값이면 미배정으로 되돌림. */
  updateScheduledTime(id: string, time: string): Promise<boolean>;
  /** 예약 내용 수정(투어·날짜·시간·인원·이름·연락처·메시지). 상태·메모·접수시각은 유지. */
  update(id: string, input: NewInquiry): Promise<boolean>;
  delete(id: string): Promise<boolean>;
}
