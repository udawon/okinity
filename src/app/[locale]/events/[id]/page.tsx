import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { Link } from '@/i18n/routing';
import { isAdminPreview } from '@/lib/admin-preview';
import { EVENTS_KEY, eventState, offText, parseEvents, periodText, type EventState, type SeaEvent } from '@/lib/events';
import { cdnMedia } from '@/lib/media';
import { koOnlyAlternates } from '@/lib/seo';
import { getSiteContent } from '@/lib/site-content';
import { getTourCatalogEntry } from '@/lib/tour';
import { jstDateKey } from '@/lib/visit-key';
import DraftNotice from '@/components/DraftNotice';
import Photo from '@/components/Photo';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ locale: string; id: string }> };

/** 아직 안 올렸거나 보이기 전인 행사는 어드민에 들어간 사람에게만 열린다 */
const load = cache(async (id: string): Promise<{ event: SeaEvent; state: EventState } | null> => {
  const event = parseEvents(await getSiteContent(EVENTS_KEY)).find((e) => e.id === id);
  if (!event) return null;
  const state = eventState(event, jstDateKey());
  const open = state === 'live' || (state === 'over' && event.published);
  return open || (await isAdminPreview()) ? { event, state } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const found = await load(id);
  if (!found) return { robots: { index: false } };
  const { event: e, state } = found;
  return {
    title: `${e.title} · 오키나와 바다 투어 행사`,
    description: [e.benefit, `${periodText(e.from, e.to)} 오키나와 바다 투어에 오시는 분께 드려요.`, e.body.split('\n')[0]].filter(Boolean).join('. ').slice(0, 150),
    alternates: koOnlyAlternates(`/events/${e.id}`),
    ...(e.photo ? { openGraph: { images: [{ url: cdnMedia(e.photo) }] } } : {}),
    // 끝난 행사가 검색에 남아 손님을 헛걸음하게 하지 않는다
    ...(state === 'live' ? {} : { robots: { index: false, follow: true } })
  };
}

/** 행사 한 장 — 초대장을 펼친 모습. 혜택이 가장 크고, 금액은 투어 화면에만 적는다. */
export default async function EventPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (locale !== 'ko') redirect(`/${locale}`);
  const found = await load(id);
  if (!found) notFound();
  const { event: e, state } = found;
  const over = state === 'over';
  const tours = e.tours.flatMap((slug) => getTourCatalogEntry(slug) ?? []);

  return (
    <article className="event" data-plain={e.photo ? undefined : ''} data-hide-book>
      {(state === 'draft' || state === 'soon') && <DraftNotice editHref={`/admin/marketing/events/${e.id}`} />}
      {e.photo && (
        <div className="event-photo" aria-hidden>
          <Photo src={cdnMedia(e.photo)} alt="" sizes="(max-width: 860px) 100vw, 70vw" fetchPriority="high" />
        </div>
      )}
      <div className="event-say on-water">
        <p className="name">{over ? `${e.title}, 끝난 행사예요` : e.title}</p>
        <h1>{e.benefit}</h1>
        <p className="lead">
          {periodText(e.from, e.to)}
          {over ? '까지 드렸어요' : ' 오시는 분께 드려요'}
        </p>
        {e.body.trim() && <p className="body-text whitespace-pre-line">{e.body.trim()}</p>}
        <div className="event-tours">
          <h2>{over ? '지금 만날 수 있는 바다' : tours.length ? '이 투어에 드려요' : '모든 투어에 드려요'}</h2>
          <ul>
            {(over ? [] : tours).map((t) => (
              <li key={t.slug}>
                <Link href={`/tours/${t.slug}`} className="more">
                  {t.name}
                </Link>
              </li>
            ))}
            {(over || !tours.length) && (
              <li>
                <Link href="/#activities" className="more">
                  투어 둘러보기
                </Link>
              </li>
            )}
          </ul>
          {!over && offText(e.off) && <p className="mt-4 text-[16px]">할인은 투어 화면의 예약 칸에 적어 두었어요.</p>}
        </div>
        {!over && (
          <Link href={tours.length === 1 ? `/reserve?tour=${tours[0].slug}` : '/reserve'} className="go mt-8">
            투어 예약하기
          </Link>
        )}
      </div>
    </article>
  );
}
