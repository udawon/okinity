import { getInquiryStore } from '@/lib/inquiries';
import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { getSchedule } from '@/lib/content';
import { parseTourPrices } from '@/lib/tour-pricing';
import { normalizeScheduleItems, blockedDateLabels } from '@/lib/schedule-range';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import AdminShell from '@/components/admin/AdminShell';
import MonthBoard from '@/components/admin/MonthBoard';

export const dynamic = 'force-dynamic';

export default async function AdminBoardPage() {
  const enabled = isSupabaseEnabled();
  const store = await getInquiryStore();
  const inquiries = await store.list();
  const prices = enabled ? parseTourPrices(await getSiteContent(CONTENT_KEYS.tourPrices)) : {};

  // 예약 불가일(공개 일정표와 동일 출처) — 보드에도 입력 원문 라벨로 표시
  const schedVal = enabled ? await getSiteContent(CONTENT_KEYS.schedule) : null;
  const overrideItems = (schedVal as { items?: unknown } | null)?.items;
  const schedItems = Array.isArray(overrideItems)
    ? normalizeScheduleItems(overrideItems)
    : getSchedule();
  const blockedDates = blockedDateLabels(schedItems); // 기간 일정은 모든 날짜로 전개

  // 오늘(오키나와 JST) 기준 — 서버/클라 동일 문자열 보장
  const todayKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

  return (
    <AdminShell title="달력">
      <p className="note mb-4">날짜를 누르면 그날의 예약을 시간대로 볼 수 있어요. 매출은 손님에게 보이지 않아요.</p>
      <MonthBoard inquiries={inquiries} prices={prices} todayKey={todayKey} blockedDates={blockedDates} />
    </AdminShell>
  );
}
