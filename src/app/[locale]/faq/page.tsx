import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { site } from '@/config/site.config';
import { FAQ_KEY, askGuide, liveFaq, parseFaq } from '@/lib/faq';
import { koOnlyAlternates } from '@/lib/seo';
import { getSiteContent } from '@/lib/site-content';
import { faqPageJsonLd, jsonLdHtml } from '@/lib/structured-data';
import { getTourCatalogEntry } from '@/lib/tour';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const items = liveFaq(parseFaq(await getSiteContent(FAQ_KEY)));
  return {
    title: '자주 묻는 질문',
    description: items.length ? `${items.slice(0, 3).map((i) => i.ask).join(' ')} 오키니티가 직접 답합니다.` : undefined,
    alternates: koOnlyAlternates('/faq')
  };
}

/** 자주 묻는 질문 — 어드민 "빠진 질문"에서 올린 답이 모이는 곳. 한국어만, 올린 답이 없으면 화면도 없다. */
export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'ko') redirect(`/${locale}`);
  setRequestLocale(locale);
  const items = liveFaq(parseFaq(await getSiteContent(FAQ_KEY)));
  if (!items.length) notFound();

  return (
    <article className="page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqPageJsonLd({ url: `${site.url}/ko/faq`, items })) }}
      />
      <header className="on-water">
        <h1>자주 묻는 질문</h1>
      </header>
      <div className="asked">
        {items.map((i) => {
          const tours = askGuide(i.question).tours.flatMap((slug) => {
            const name = getTourCatalogEntry(slug)?.name;
            return name ? [{ slug, name }] : [];
          });
          return (
            <section key={i.question} className="on-water" data-edit="go:faq">
              <h2 className="user-text">{i.ask}</h2>
              <p className="user-text whitespace-pre-line">{i.answer}</p>
              {tours.length > 0 && (
                <p className="meta">
                  {tours.map((t) => (
                    <Link key={t.slug} href={`/tours/${t.slug}`}>
                      {t.name}
                    </Link>
                  ))}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </article>
  );
}
