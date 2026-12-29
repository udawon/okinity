import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { parseTourTimes } from '@/lib/tour-times';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import AdminShell from '@/components/admin/AdminShell';
import TourTimesForm from '@/components/admin/TourTimesForm';

export const dynamic = 'force-dynamic';

export default async function AdminTourTimesPage() {
  const enabled = isSupabaseEnabled();
  const value = enabled ? await getSiteContent(CONTENT_KEYS.tourTimes) : null;
  const defaults = parseTourTimes(value);

  return (
    <AdminShell title="출발 시간">
      <p className="note mb-5">손님이 예약할 때 고르는 시간이에요. 여러 개면 쉼표로 나눠 적어요.</p>
      <TourTimesForm defaults={defaults} disabled={!enabled} />
    </AdminShell>
  );
}
