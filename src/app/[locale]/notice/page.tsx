import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { parseNoticeItems, publishedNotices, excerptOf, mediaLabel } from '@/lib/notice';
import { koOnlyAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

function formatDate(date: string, locale: string): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return date;
  // 날짜만 저장('YYYY-MM-DD' = UTC 자정) — UTC 로 읽어야 하루 밀림이 없다.
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }).format(
    d
  );
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'notice' });
  return {
    title: t('title'),
    description: t('intro'),
    alternates: koOnlyAlternates('/notice') // 한국어 전용 — EN/JA 대체 주소 선언 안 함
  };
}

export default async function NoticeListPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // 블로그·공지는 한국어 콘텐츠 전용 — EN/JA에서는 홈으로 보낸다(메뉴에서도 숨김).
  if (locale !== 'ko') redirect(`/${locale}`);
  setRequestLocale(locale);
  const t = await getTranslations('notice');

  const value = await getSiteContent(CONTENT_KEYS.notice);
  const posts = publishedNotices(parseNoticeItems(value?.items));

  return (
    <section className="page">
      <header className="on-water mb-7">
        <h1>{t('title')}</h1>
        <p className="lead">{t('intro')}</p>
      </header>
      {posts.length === 0 ? (
        <p className="on-water text-[17px]">{t('empty')}</p>
      ) : (
        <ul className="face log notes" data-panel>
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/notice/${p.id}`} data-edit={`go:notice/${p.id}`}>
                <span className="c">
                  {formatDate(p.date, locale)}
                  {/* 첨부 여부만 표시 — 목록에서는 미디어를 로드하지 않는다(전송량 0). */}
                  {[p.pinned && '고정', mediaLabel(p)].filter(Boolean).map((x) => (
                    <span key={String(x)}> · {x}</span>
                  ))}
                </span>
                <span className="tx">
                  <h2 className="user-text">{p.title || '(제목 없음)'}</h2>
                  {excerptOf(p) && <span className="c mt-1 line-clamp-2">{excerptOf(p)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
