import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getSchedule, type ScheduleItem } from '@/lib/content';
import { normalizeScheduleItems } from '@/lib/schedule-range';
import { getSiteContent, getSiteContentMap, localizedContentKey, tourDocsIn, CONTENT_KEYS } from '@/lib/site-content';
import { parseTourTimes } from '@/lib/tour-times';
import { TOUR_CATALOG, reserveOptionsFor } from '@/lib/tour';
import { localeAlternates } from '@/lib/seo';
import { EVENTS_KEY, liveEvents, parseEvents } from '@/lib/events';
import { jstDateKey } from '@/lib/visit-key';
import { LiveEvents } from '@/components/event/live-events';
import ReservePlanner from '@/components/ReservePlanner';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'reservation' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: localeAlternates(locale, '/reserve')
  };
}

export default async function ReservePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('schedule');
  const tr = await getTranslations('reservation');

  // 어드민이 지정한 일정/휴무만(확정 예약은 공개 일정표에 연동하지 않음).
  // 과거 저장분(구 status 체계)은 normalize에서 현재 구분으로 변환된다.
  const override = await getSiteContent(CONTENT_KEYS.schedule);
  const overrideItems = (override as { items?: unknown } | null)?.items;
  const items: ScheduleItem[] = Array.isArray(overrideItems)
    ? normalizeScheduleItems(overrideItems)
    : getSchedule();

  // 투어별 가능 시간대(어드민 설정) — 예약 폼의 시간대 선택지.
  const tourTimes = parseTourTimes(await getSiteContent(CONTENT_KEYS.tourTimes));

  // 투어별 선택 옵션(예: 스노클링 일반/프라이빗) — 예약 폼 옵션 칸. 기록용 이름은 한국어 저장본.
  const tourKeys = TOUR_CATALOG.flatMap((t) => {
    const k = CONTENT_KEYS.tour(t.slug);
    return [k, localizedContentKey(k, locale)];
  });
  const tourOptions = reserveOptionsFor(tourDocsIn(await getSiteContentMap(Array.from(new Set(tourKeys))), locale));

  const events = locale === 'ko' ? liveEvents(parseEvents(await getSiteContent(EVENTS_KEY)), jstDateKey()) : [];

  const statusLabel: Record<ScheduleItem['status'], string> = {
    tour: t('kindTour'),
    special: t('kindSpecial'),
    blocked: t('kindBlocked')
  };

  return (
    <section className="page" data-sea-floor data-edit="go:schedule">
      <header className="on-water mb-7">
        <h1>{tr('heading')}</h1>
        <p className="lead">{tr('intro')}</p>
      </header>
      <LiveEvents events={events}>
        <ReservePlanner
          items={items}
          locale={locale}
          statusLabel={statusLabel}
          tourTimes={tourTimes}
          tourOptions={tourOptions}
        />
      </LiveEvents>
    </section>
  );
}
