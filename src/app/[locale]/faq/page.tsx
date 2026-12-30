import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import FaqList from '@/components/FaqList';
import { site } from '@/config/site.config';
import { FAQ_KEY, liveFaq, parseFaq, toursOf } from '@/lib/faq';
import { koOnlyAlternates } from '@/lib/seo';
import { getSiteContent } from '@/lib/site-content';
import { faqPageJsonLd, jsonLdHtml } from '@/lib/structured-data';
import { TOUR_CATALOG, getTourCatalogEntry } from '@/lib/tour';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const items = liveFaq(parseFaq(await getSiteContent(FAQ_KEY)));
  return {
    title: '자주 묻는 질문',
    description: items.length ? `${items.slice(0, 3).map((i) => i.ask).join(' ')} 오키니티가 직접 답합니다.` : undefined,
    alternates: koOnlyAlternates('/faq')
  };
}

/** 자주 묻는 질문 — 어드민에서 올린 답이 모이는 곳. 한국어만, 올린 답이 없으면 화면도 없다. */
export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'ko') redirect(`/${locale}`);
  setRequestLocale(locale);
  const items = liveFaq(parseFaq(await getSiteContent(FAQ_KEY)));
  if (!items.length) notFound();
  const rows = items.map((i) => {
    const tours = toursOf(i).flatMap((slug) => getTourCatalogEntry(slug) ?? []);
    return { ask: i.ask, answer: i.answer, groups: [...new Set(tours.map((t) => t.categoryId))], tours: tours.map(({ slug, name }) => ({ slug, name })) };
  });
  const groups = [...new Map(TOUR_CATALOG.map((t) => [t.categoryId, t.categoryTitle]))]
    .filter(([id]) => rows.some((r) => r.groups.includes(id)))
    .map(([id, title]) => ({ id, title }));

  return (
    <article className="page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqPageJsonLd({ url: `${site.url}/ko/faq`, items })) }}
      />
      <header className="on-water">
        <h1>자주 묻는 질문</h1>
      </header>
      <FaqList rows={rows} groups={groups} />
    </article>
  );
}
