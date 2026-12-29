import Link from 'next/link';
import { getSiteContentMap, CONTENT_KEYS } from '@/lib/site-content';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import { ACTIVITIES } from '@/components/ocean-home-data';
import { resolveTourDetail, tourImages } from '@/lib/tour';
import AdminShell from '@/components/admin/AdminShell';
import TranslationSyncPanel from '@/components/admin/TranslationSyncPanel';
import { staleByLocale, syncItems, syncKeys } from '@/lib/content-sync-server';
import { translationEnabled } from '@/lib/translate';

export const dynamic = 'force-dynamic';
// "번역 맞추기"(서버액션)가 이 페이지 함수에서 실행 — 콘텐츠 하나 번역 대기 시간 확보
export const maxDuration = 60;

export default async function AdminToursPage() {
  const enabled = isSupabaseEnabled();
  // 번역 대상 콘텐츠 전체(투어·낚시 클래스·공통 안내·소개·갤러리)의 한·영·일 저장본과 번역 기억을 한 번에 조회
  const items = syncItems();
  const map = enabled ? await getSiteContentMap(items.flatMap((i) => syncKeys(i.key))) : {};
  const status = items.map((i) => ({ key: i.key, label: i.label, ...staleByLocale(map, i) }));
  const staleOf = Object.fromEntries(status.map((s) => [s.key, s.en + s.ja]));

  return (
    <AdminShell title="투어 상세">
      {enabled && <TranslationSyncPanel items={status} enabled={translationEnabled()} />}


      <div className="max-w-[980px] space-y-10">
        {ACTIVITIES.map((a) => (
          <section key={a.id}>
            <h2 className="cap">{a.title}</h2>
            <ul className="lines">
              {a.tours.map((t) => {
                const k = CONTENT_KEYS.tour(t.slug);
                const detail = resolveTourDetail(t.slug, map[k]);
                const hasContent = detail.summary || detail.body || detail.heroImage;
                const stale = staleOf[k] ?? 0;
                return (
                  <li key={t.slug}>
                    <Link href={`/admin/tours/${t.slug}`}>
                      <b>{t.name}</b>
                      <small>
                        사진 {tourImages(detail).length}장
                        {hasContent && stale > 0 && ` · 번역 필요 ${stale}칸`}
                        {!detail.published && <i>{hasContent ? ' · 숨김' : ' · 아직 안 씀'}</i>}
                      </small>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </AdminShell>
  );
}
