import { getSchedule, type ScheduleItem } from '@/lib/content';
import { normalizeScheduleItems } from '@/lib/schedule-range';
import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import AdminShell from '@/components/admin/AdminShell';
import ScheduleForm from '@/components/admin/ScheduleForm';

export const dynamic = 'force-dynamic';

export default async function AdminSchedulePage() {
  const enabled = isSupabaseEnabled();
  const value = enabled ? await getSiteContent(CONTENT_KEYS.schedule) : null;
  const overrideItems = (value as { items?: unknown } | null)?.items;
  // 과거 저장분(휴무/오전만/오후만 상태 체계)도 현재 구분으로 자동 변환해 보여준다.
  const defaults: ScheduleItem[] = Array.isArray(overrideItems)
    ? normalizeScheduleItems(overrideItems)
    : getSchedule();

  return (
    <AdminShell title="일정 · 쉬는 날">
      <div className="note mb-5 max-w-[46em]">
        <p>
          날짜를 누르고 적은 뒤 <b>일정표 저장</b>을 누르면 홈과 예약 달력에 그대로 보여요.
        </p>
        <details className="more-help">
          <summary>색과 기간 일정 안내</summary>
          <p>
            이 화면에서는 투어·프로그램이 파랑, 특별 일정이 노랑, 예약 불가가 빨강이에요. 손님 달력에서는 흰 띠, 흰 테두리, 빗금으로 보여요. 예약 불가로 적은 날은 손님이 고를 수 없어요. 끝나는 날을 함께 적으면
            그사이 모든 날에 보여요. 긴 일정을 한꺼번에 고칠 때는 목록 보기가 편해요.
          </p>
        </details>
      </div>
      <ScheduleForm defaults={defaults} disabled={!enabled} />
    </AdminShell>
  );
}
