import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { site } from '@/config/site.config';
import { CARDS_KEY, cardUrl, isSent, parseCards } from '@/lib/cards';
import { EVENTS_KEY, liveEvents, parseEvents } from '@/lib/events';
import { cdnMedia } from '@/lib/media';
import { getSiteContentMap } from '@/lib/site-content';
import { TOUR_CATALOG } from '@/lib/tour';
import { jstDateKey } from '@/lib/visit-key';
import InviteCard from '@/components/event/InviteCard';
import Photo from '@/components/Photo';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '인스타그램에서 본 그 투어', robots: { index: false, follow: true } };

/** 카드가 많아져도 폰에서 가볍게 */
const SHOWN = 24;

/**
 * SNS 소개란에 거는 주소 — 인스타그램에서 본 카드를 누르면 그 투어로 간다.
 * 카드마다 꼬리표가 붙은 주소라 어느 카드를 보고 왔는지 예약까지 남는다. 꼬리표를 새로 읽게 <a>로 화면을 통째로 연다.
 */
export default async function SnsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ from?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  if (locale !== 'ko') redirect(`/${locale}`);
  const place = /^tiktok/.test((await searchParams).from ?? '') ? 'tiktok' : 'instagram';
  const map = await getSiteContentMap([CARDS_KEY, EVENTS_KEY]);
  const events = liveEvents(parseEvents(map[EVENTS_KEY]), jstDateKey());
  const on = new Set(events.map((e) => e.id));
  const cards = parseCards(map[CARDS_KEY])
    .filter((c) => c.state === 'approved' && isSent(c) && c.cover && (c.kind !== 'event' || on.has(c.from)))
    .sort((a, b) => b.on.localeCompare(a.on))
    .slice(0, SHOWN);
  const here = (url: string) => url.replace(site.url, '');

  return (
    <section className="sns" data-hide-book>
      <div className="on-water">
        <h1>{cards.length ? '보신 카드를 누르면 그 투어로 가요' : '오키나와 바다, 여기서 골라 보세요'}</h1>
      </div>
      {events[0] && (
        <Link href={`/events/${events[0].id}`} className="invite" data-plain={events[0].photo ? undefined : ''}>
          <InviteCard event={events[0]} />
        </Link>
      )}
      {cards.length > 0 && (
        <ul className="grid-3">
          {cards.map((c) => (
            <li key={c.code}>
              <a href={here(cardUrl(c, place, site.url))}>
                <Photo src={cdnMedia(c.cover)} alt={`${c.title} ${c.sub}`.trim()} sizes="(max-width: 760px) 33vw, 250px" loading="lazy" decoding="async" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-7 flex flex-wrap gap-2">
        {TOUR_CATALOG.filter((t) => ['blue-cave-snorkeling', 'blue-cave-dive', 'kerama-dive', 'ow-course', 'trial-fishing-4h', 'luxury-yacht-cruise'].includes(t.slug)).map((t) => (
          <li key={t.slug}>
            <Link href={`/tours/${t.slug}`} className="more">
              {t.name}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/reserve" className="go mt-7">
        투어 예약하기
      </Link>
    </section>
  );
}
