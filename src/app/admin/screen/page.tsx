import { FAQ_KEY, liveFaq, parseFaq } from '@/lib/faq';
import { getSiteContent } from '@/lib/site-content';
import { TOUR_CATALOG } from '@/lib/tour';
import AdminShell from '@/components/admin/AdminShell';
import ScreenEditor from '@/components/admin/ScreenEditor';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // 저장 뒤 EN/JA 자동 번역을 기다린다

/** 눌러서 고치기 — 손님 화면을 그대로 띄워 놓고, 누른 글이나 사진만 바꾼다. */
export default async function AdminScreenPage({ searchParams }: { searchParams: Promise<{ at?: string }> }) {
  const { at = '' } = await searchParams;
  const hasFaq = liveFaq(parseFaq(await getSiteContent(FAQ_KEY))).length > 0;
  const tours = TOUR_CATALOG.map((t) => ({ slug: t.slug, name: t.name, group: t.categoryTitle }));
  const start = /^\/ko(\/[\w-]+){0,2}$/.test(at) ? at : '/ko';
  return (
    <AdminShell title="눌러서 고치기" wide>
      <ScreenEditor start={start} tours={tours} hasFaq={hasFaq} />
    </AdminShell>
  );
}
