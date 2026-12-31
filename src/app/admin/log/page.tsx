import { getInquiryStore } from '@/lib/inquiries';
import { getSiteContentMap, CONTENT_KEYS } from '@/lib/site-content';
import { parseSettlementMap } from '@/lib/inquiry-settlement';
import { parseBlogItems } from '@/lib/blog';
import { recentTours } from '@/lib/admin-next';
import { getTourCatalogEntry } from '@/lib/tour';
import { jstDateKey } from '@/lib/visit-key';
import AdminShell from '@/components/admin/AdminShell';
import LogMaker from '@/components/admin/LogMaker';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // 원님 맥의 Gemini가 다듬는 동안 기다린다

/** 투어 기록 남기기 — 폰에서 사진을 고르고 몇 번 누르면 글이 된다. */
export default async function AdminLogPage({
  searchParams
}: {
  searchParams: Promise<{ tour?: string; date?: string }>;
}) {
  const { tour, date } = await searchParams;
  const today = jstDateKey();
  const [inquiries, map] = await Promise.all([
    getInquiryStore().then((s) => s.list()),
    getSiteContentMap([CONTENT_KEYS.inquirySettlement, CONTENT_KEYS.blog])
  ]);
  const tours = recentTours({
    today,
    hour: 24,
    inquiries,
    settlements: parseSettlementMap(map[CONTENT_KEYS.inquirySettlement]),
    posts: parseBlogItems(map[CONTENT_KEYS.blog]?.items)
  }).filter((t) => !t.draft); // 써 둔 글이 있는 투어는 첫 화면에서 그 글로 이어진다
  const asked = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today && tour && getTourCatalogEntry(tour) ? { date, slug: tour } : null;
  const start = asked ?? (tours[0] ? { date: tours[0].date, slug: tours[0].slug } : { date: today, slug: '' });

  return (
    <AdminShell title="투어 기록 남기기">
      <LogMaker today={today} start={start} fixed={Boolean(asked)} tours={tours} />
    </AdminShell>
  );
}
