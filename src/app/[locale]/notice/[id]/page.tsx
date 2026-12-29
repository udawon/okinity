import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { parseNoticeItems, excerptOf } from '@/lib/notice';
import { koOnlyAlternates } from '@/lib/seo';
import { isAdminPreview } from '@/lib/admin-preview';
import MediaFigure from '@/components/MediaFigure';
import DraftNotice from '@/components/DraftNotice';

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

/**
 * 초안(비공개)은 어드민 로그인 상태에서만 열린다 — 공개 전 미리보기용.
 * 그 외에는 지금까지와 동일하게 없는 글로 취급한다.
 */
async function loadPost(id: string) {
  const value = await getSiteContent(CONTENT_KEYS.notice);
  const post = parseNoticeItems(value?.items).find((p) => p.id === id) ?? null;
  if (!post) return null;
  if (post.published) return post;
  return (await isAdminPreview()) ? post : null;
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: 'notice' });
  const post = await loadPost(id);
  return {
    title: post?.title || t('title'),
    description: post ? excerptOf(post) : undefined,
    // 초안은 어드민에게만 보이지만, 색인 대상이 아님을 명시해 둔다.
    ...(post && !post.published ? { robots: { index: false, follow: false } } : {}),
    alternates: koOnlyAlternates(`/notice/${id}`) // 한국어 전용 — EN/JA 대체 주소 선언 안 함
  };
}

export default async function NoticePostPage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  // 블로그·공지는 한국어 콘텐츠 전용 — EN/JA에서는 홈으로 보낸다(메뉴에서도 숨김).
  if (locale !== 'ko') redirect(`/${locale}`);
  setRequestLocale(locale);
  const t = await getTranslations('notice');

  const post = await loadPost(id);
  if (!post) notFound();

  return (
    <article className="page" data-edit={`go:notice/${id}`}>
      {!post.published && <DraftNotice editHref={`/admin/notice/${post.id}`} />}

      <header className="on-water">
        <p className="crumb">
          <Link href="/notice">{t('title')}</Link>
        </p>
        <h1 className="user-text">{post.title || '(제목 없음)'}</h1>
        <p className="meta">
          {post.date && <span>{formatDate(post.date, locale)}</span>}
          {post.pinned && <span>고정</span>}
        </p>
      </header>

      <div className="user-text on-water reading mt-9">{post.body}</div>

      {post.media.length > 0 && (
        <div className="mt-10 grid max-w-[900px] gap-5">
          {post.media.map((m, i) => (
            <MediaFigure key={i} type={m.type} url={m.url} poster={m.poster} caption={m.caption} />
          ))}
        </div>
      )}
    </article>
  );
}
