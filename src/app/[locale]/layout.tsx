import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { site } from '@/config/site.config';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BookButton from '@/components/BookButton';
import Sea from '@/components/sea/Sea';
import SeaSoundButton from '@/components/sea/SeaSoundButton';
import AskWhale from '@/components/ask/AskWhale';
import VisitBeacon from '@/components/VisitBeacon';
import { FAQ_KEY, liveFaq, parseFaq } from '@/lib/faq';
import { getSiteContent } from '@/lib/site-content';
import '../globals.css';
import './site.css';


const PRELOAD_FONTS = ['title-700', 'paperlogy-500', 'paperlogy-800'].map((n) => `/fonts/${n}.woff2`);

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });

  return {
    metadataBase: new URL(site.url),
    title: {
      default: t('title'),
      template: `%s | ${site.name}`
    },
    description: t('description'),
    // og:title/description은 명시하지 않는다 — Next가 각 페이지의 최종 title/description을
    // 폴백으로 쓰므로, 여기 고정하면 하위 페이지 공유 미리보기가 홈 제목으로 오염된다.
    openGraph: {
      type: 'website',
      siteName: site.name,
      locale,
      images: [{ url: site.defaultOgImage }]
    },
    twitter: { card: 'summary_large_image' }
  };
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale)) notFound();

  // 정적 렌더링을 위해 요청 로케일 고정
  setRequestLocale(locale);
  const messages = await getMessages();
  // 올려 둔 답이 하나도 없으면 고래상어도 나오지 않는다
  const canAsk = locale === 'ko' && liveFaq(parseFaq(await getSiteContent(FAQ_KEY))).length > 0;

  return (
    <html lang={locale}>
      <body className="min-h-dvh font-sans text-white antialiased">
        {/* 첫 화면 제목·본문 글꼴만 미리 받는다(나머지는 쓰일 때) */}
        {PRELOAD_FONTS.map((href) => (
          <link key={href} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={href} />
        ))}
        <NextIntlClientProvider messages={messages}>
          <Sea />
          <Header locale={locale as Locale} />
          <main>{children}</main>
          <Footer />
          <BookButton />
          <SeaSoundButton />
          {canAsk && <AskWhale kakaoUrl={site.contact.kakaoChannel} />}
          <VisitBeacon />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
