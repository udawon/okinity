import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getGallery, type GalleryItem } from '@/lib/content';
import { getLocalizedSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { cdnMedia } from '@/lib/media';
import { localeAlternates } from '@/lib/seo';
import PhotoWall from '@/components/PhotoWall';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'gallery' });
  return {
    title: t('title'),
    description: t('subtitle'),
    alternates: localeAlternates(locale, '/gallery')
  };
}

export default async function GalleryPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('gallery');

  // 홈과 동일하게 어드민 갤러리(gallery 키) 업로드를 우선 사용, 없으면 시드(content/gallery.json).
  // 캡션 번역: gallery:en/:ja 키가 있으면 우선(없으면 한국어 폴백).
  const override = await getLocalizedSiteContent(CONTENT_KEYS.gallery, locale);
  const overrideItems = (override as { items?: unknown } | null)?.items;
  const items: GalleryItem[] = Array.isArray(overrideItems)
    ? (overrideItems as GalleryItem[]).filter(
        (g) => g && typeof g.image === 'string' && g.image.trim()
      )
    : getGallery();

  return (
    <section className="page">
      <header className="on-water mb-7">
        <h1>{t('title')}</h1>
        <p className="lead">{t('subtitle')}</p>
      </header>
      {items.length === 0 ? (
        <p className="on-water text-[17px]">{t('empty')}</p>
      ) : (
        <PhotoWall photos={items.map((it) => ({ src: cdnMedia(it.image), caption: it.caption }))} captions edit />
      )}
    </section>
  );
}
