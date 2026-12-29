'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ADMIN_COOKIE,
  SESSION_MAX_AGE_S,
  createSession,
  verifyPassword
} from '@/lib/admin-auth';
import { refresh, requireAdmin } from '@/lib/admin-guard';
import { practiceMode } from '@/lib/practice-mode';
import { resetPractice } from '@/lib/practice';
import {
  getInquiryStore,
  INQUIRY_STATUSES,
  NewInquirySchema,
  type InquiryStatus
} from '@/lib/inquiries';
import { readForEdit, setSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import {
  InquirySettlementSchema,
  parseSettlementMap,
  type InquirySettlement
} from '@/lib/inquiry-settlement';

export type LoginState = { error?: string };

export async function login(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const password = String(formData.get('password') ?? '');
  if (!verifyPassword(password)) {
    return { error: 'invalid' };
  }

  await openSession(process.env.NODE_ENV === 'production');
  redirect(adminPath(formData));
}

async function openSession(secure: boolean): Promise<void> {
  (await cookies()).set(ADMIN_COOKIE, await createSession(), {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_S
  });
}

/** open-redirect 방지: /admin 하위 경로만 허용 */
function adminPath(formData: FormData): string {
  const from = String(formData.get('from') ?? '');
  return /^\/admin(\/|$|\?)/.test(from) ? from : '/admin';
}

/** 연습판은 비밀번호 없이 들어간다(본 사이트에서는 아무 일도 하지 않는다). */
export async function enterPractice(formData: FormData): Promise<void> {
  if (!practiceMode()) redirect('/admin/login');
  await openSession(Boolean(process.env.VERCEL_ENV));
  redirect(adminPath(formData));
}

/** 연습으로 저장한 것을 모두 버리고 처음 상태로. */
export async function startPracticeOver(): Promise<void> {
  await requireAdmin();
  if (practiceMode()) await resetPractice();
  redirect('/admin');
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  redirect('/admin/login');
}

export async function updateInquiryStatus(
  id: string,
  status: string
): Promise<void> {
  // 서버액션은 외부에서 직접 호출 가능하므로 세션을 재검증한다(미들웨어 외 2차 방어).
  await requireAdmin();
  if (!INQUIRY_STATUSES.includes(status as InquiryStatus)) {
    throw new Error('invalid status');
  }
  const store = await getInquiryStore();
  await store.updateStatus(id, status as InquiryStatus);
  refresh('/admin', 'layout'); // 오늘·예약 관리 등 어드민 하위 전체
  refresh('/admin/board');
}

export async function updateInquiryNote(id: string, note: string): Promise<void> {
  await requireAdmin();
  if (note.length > 2000) throw new Error('note too long');
  const store = await getInquiryStore();
  await store.updateNote(id, note);
  refresh('/admin', 'layout'); // 오늘·예약 관리 등 어드민 하위 전체
  refresh('/admin/board');
}

export async function updateScheduledTime(id: string, time: string): Promise<void> {
  await requireAdmin();
  // HH:MM 또는 빈 문자열만 허용
  if (time && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('invalid time');
  const store = await getInquiryStore();
  await store.updateScheduledTime(id, time);
  refresh('/admin', 'layout'); // 오늘·예약 관리 등 어드민 하위 전체
  refresh('/admin/board');
}

export async function updateInquiry(id: string, input: unknown): Promise<void> {
  await requireAdmin();
  const parsed = NewInquirySchema.safeParse(input);
  if (!parsed.success) throw new Error('invalid inquiry');
  const store = await getInquiryStore();
  await store.update(id, parsed.data);
  refresh('/admin', 'layout'); // 오늘·예약 관리 등 어드민 하위 전체
  refresh('/admin/board');
}

/**
 * 예약 정산(확정일+금액 ₩/¥) 저장 — site_content `inquiry_settlement` 의 해당 id만 read-modify-write.
 * DB 컬럼 추가 없이 운영자 입력을 보관한다. (확정일은 월별/수익 집계 기준일)
 */
export async function saveInquirySettlement(id: string, input: unknown): Promise<void> {
  await requireAdmin();
  if (!id || typeof id !== 'string') throw new Error('invalid id');
  const parsed = InquirySettlementSchema.safeParse(input);
  if (!parsed.success) throw new Error('invalid settlement');
  // 확정일은 빈 문자열 또는 YYYY-MM-DD 만 허용
  const cd = parsed.data.confirmedDate.trim();
  if (cd && !/^\d{4}-\d{2}-\d{2}$/.test(cd)) throw new Error('invalid date');

  const map = parseSettlementMap(await readForEdit(CONTENT_KEYS.inquirySettlement));
  const next: InquirySettlement = {
    confirmedDate: cd,
    amountJPY: parsed.data.amountJPY != null ? Math.round(parsed.data.amountJPY) : undefined,
    amountKRW: parsed.data.amountKRW != null ? Math.round(parsed.data.amountKRW) : undefined
  };
  // 모두 비었으면 항목 제거(불필요한 잔재 방지)
  if (!next.confirmedDate && next.amountJPY == null && next.amountKRW == null) {
    delete map[id];
  } else {
    map[id] = next;
  }
  await setSiteContent(CONTENT_KEYS.inquirySettlement, { items: map });
  refresh('/admin', 'layout'); // 오늘·예약 관리 등 어드민 하위 전체
  refresh('/admin/board');
}

export async function deleteInquiry(id: string): Promise<void> {
  // 서버액션은 외부에서 직접 호출 가능하므로 세션을 재검증한다(미들웨어 외 2차 방어).
  await requireAdmin();
  const store = await getInquiryStore();
  await store.delete(id);
  refresh('/admin', 'layout'); // 오늘·예약 관리 등 어드민 하위 전체
  refresh('/admin/board');
}
