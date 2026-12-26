import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { parseBlogItems, publishedSorted } from '@/lib/blog';
import { koOnlyAlternates } from '@/lib/seo';
import LogRow from '@/components/LogRow';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'blog' });
  return {
    title: t('sectionTitle'),
    description: t('sectionIntro'),
    alternates: koOnlyAlternates('/blog') // 한국어 전용 — EN/JA 대체 주소 선언 안 함
  };
}

export default async function BlogListPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // 블로그·공지는 한국어 콘텐츠 전용 — EN/JA에서는 홈으로 보낸다(메뉴에서도 숨김).
  if (locale !== 'ko') redirect(`/${locale}`);
  setRequestLocale(locale);
  const t = await getTranslations('blog');

  const value = await getSiteContent(CONTENT_KEYS.blog);
  const posts = publishedSorted(parseBlogItems(value?.items));

  return (
    <section className="page">
      <header className="on-water mb-7">
        <h1>{t('sectionTitle')}</h1>
        <p className="lead">{t('sectionIntro')}</p>
      </header>
      {posts.length === 0 ? (
        <p className="on-water text-[17px]">{t('empty')}</p>
      ) : (
        <div className="face log posts" data-panel>
          {posts.map((p) => (
            <LogRow key={p.id} post={p} />
          ))}
        </div>
      )}
    </section>
  );
}
