import type { Metadata } from 'next';
import { hasFreePhotos } from '@/lib/tour-brief';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/routing';
import {
  getLocalizedSiteContent,
  getSiteContentMap,
  localizedContentKey,
  CONTENT_KEYS
} from '@/lib/site-content';
import {
  bookableOptions,
  classPrice,
  extractAgeRange,
  getTourCatalogEntry,
  resolveTourDetail,
  parseFishingClasses,
  isTourPublished,
  splitLines,
  startingPrice,
  tourHasClasses,
  tourImages,
  TOUR_NAME_NAV_KEY
} from '@/lib/tour';
import { hideFromSearch, tourTitleKey } from '@/lib/tour-title';
import { parseTourBody, isRuleSection, withoutFlowBlocks, type BodyBlock, type ParsedBody } from '@/lib/tour-body';
import { activeNoticeIds, parseTourNotices, sectionCoveredByNotice } from '@/lib/tour-notices';
import { EVENTS_KEY, eventForTour, liveEvents, parseEvents } from '@/lib/events';
import { FAQ_KEY, faqForTour, parseFaq } from '@/lib/faq';
import { jstDateKey } from '@/lib/visit-key';
import { parseTourTimes } from '@/lib/tour-times';
import { getJpyKrwRate } from '@/lib/exchange-rate';
import { cdnMedia } from '@/lib/media';
import { localeAlternates } from '@/lib/seo';
import { firstYenAmount, jsonLdHtml, tourOffer, touristTripJsonLd } from '@/lib/structured-data';
import { site } from '@/config/site.config';
import TourGallery from '@/components/tour/TourGallery';
import TourSectionNav from '@/components/tour/TourSectionNav';
import TourFacts, { type TourFact } from '@/components/tour/TourFacts';
import TourBlocks from '@/components/tour/TourBlocks';
import TourSteps from '@/components/tour/TourSteps';
import Icon from '@/components/tour/icons';
import {
  BookingCard,
  MobileBookBar,
  TourBookingProvider,
  TourClassCards,
  TourOptionCards,
  type BookingInfo
} from '@/components/tour/TourBooking';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const entry = getTourCatalogEntry(slug);
  if (!entry) return {}; // 카탈로그에 없으면(404) 부모 기본값 상속(타이틀 중복 방지)
  // 표시명은 로케일별(nav 키). title 템플릿('%s | OKINITY')이 브랜드를 자동으로 붙인다.
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const navKey = TOUR_NAME_NAV_KEY[slug];
  const tourName = navKey ? tNav(navKey) : entry.name;
  const key = CONTENT_KEYS.tour(slug);
  const [localized, map] = await Promise.all([
    getLocalizedSiteContent(key, locale),
    getSiteContentMap([key, CONTENT_KEYS.tourNotices])
  ]);
  const detail = resolveTourDetail(slug, localized);
  const t = await getTranslations({ locale, namespace: 'tourDetail' });
  const description = detail.summary?.trim() || t('metaFallback', { name: tourName });
  const hidden = hideFromSearch({
    published: isTourPublished(resolveTourDetail(slug, map[key] ?? null)), // 공개 여부는 언어 공통(한국어 저장본)
    storeRead: Object.keys(map).length > 0
  });
  return {
    title: t(tourTitleKey(slug), { name: tourName }),
    description,
    ...(hidden ? { robots: { index: false, follow: true } } : {}),
    alternates: localeAlternates(locale, `/tours/${slug}`)
  };
}

/** 섹션 제목 — 모바일 목차 탭이 id 로 이동한다(위쪽 띠·탭만큼의 여백은 .tour-h). */
function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="tour-h on-water">
      {children}
    </h2>
  );
}

/** 공통 안내 본문(표기법 동일)을 한 덩어리 블록으로 — 안쪽 ★제목★ 은 소제목으로. */
function flattenBody(parsed: ParsedBody): BodyBlock[] {
  return [
    ...parsed.intro,
    ...parsed.sections.flatMap((s) => [{ type: 'subhead', text: s.title } as BodyBlock, ...s.blocks])
  ];
}

export default async function TourDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const entry = getTourCatalogEntry(slug);
  if (!entry) notFound();

  const tNav = await getTranslations('nav');
  const t = await getTranslations('tourDetail');
  // 표시명·카테고리명은 로케일별(nav 키). 매핑 없으면 카탈로그 한국어명으로 폴백.
  const navKey = TOUR_NAME_NAV_KEY[slug];
  const tourName = navKey ? tNav(navKey) : entry.name;
  const categoryName = tNav(entry.categoryId);

  // 한 번의 조회로: 투어(ko·로케일), 투어 시간대, 공통 안내(그 언어 키 — 한국어로 폴백하지 않음).
  const tourKey = CONTENT_KEYS.tour(slug);
  const localizedKey = localizedContentKey(tourKey, locale);
  const noticesKey = localizedContentKey(CONTENT_KEYS.tourNotices, locale);
  const contentMap = await getSiteContentMap(
    Array.from(new Set([tourKey, localizedKey, CONTENT_KEYS.tourTimes, noticesKey, ...(locale === 'ko' ? [FAQ_KEY, EVENTS_KEY] : [])]))
  );
  // 텍스트는 로케일 우선(없으면 ko 폴백). 사진·요금 숫자·공통 안내 켜기는 언어 중립이라 항상 ko 키 값.
  const detail = resolveTourDetail(slug, contentMap[localizedKey] ?? contentMap[tourKey] ?? null);
  const base = resolveTourDetail(slug, contentMap[tourKey] ?? null);
  const images = tourImages(base).map(cdnMedia);
  const showDetail = isTourPublished(base); // 공개 여부는 언어 공통(한국어 저장본)
  const included = splitLines(detail.included);
  const times = parseTourTimes(contentMap[CONTENT_KEYS.tourTimes])[slug] ?? [];

  const showClasses = tourHasClasses(slug); // 낚시 투어 → 클래스(미들/럭셔리) 카드
  // 클래스는 낚시 공통(단일 키) — 모든 낚시 투어가 동일한 미들/럭셔리 콘텐츠를 공유.
  const fishingClasses = showClasses
    ? parseFishingClasses(await getLocalizedSiteContent(CONTENT_KEYS.fishingClasses, locale))
    : null;
  const classPrices =
    showClasses && (classPrice(detail, 'middle') || classPrice(detail, 'luxury'))
      ? { middle: classPrice(detail, 'middle'), luxury: classPrice(detail, 'luxury') }
      : null;
  // 선택 옵션(예: 일반 / 프라이빗) — 요금은 한국어 저장본, 이름·설명은 이 언어 저장본.
  const options = bookableOptions(slug, base, detail);

  // 원화 참고는 한국어 페이지에서만, 실시간 환율을 받았을 때만(폴백 환율은 오해 소지).
  const rate = locale === 'ko' ? await getJpyKrwRate() : null;

  // ── 본문 자동 서식 + 공통 안내 ──
  // 진행 순서 칸을 채웠으면 본문의 "A -> B" 흐름 그림은 빼서 같은 그림이 두 번 나오지 않게 한다.
  const steps = detail.steps.filter((s) => s.name.trim());
  const body = showDetail ? parseTourBody(detail.body) : { intro: [], sections: [] };
  const parsed = steps.length ? withoutFlowBlocks(body) : body;
  const active = showDetail ? activeNoticeIds(base.notices) : [];
  const notices = active.length ? parseTourNotices(contentMap[noticesKey], locale) : null;
  const bodySections = parsed.sections.filter((s) => !sectionCoveredByNotice(s.title, active));
  const mainSections = bodySections.filter((s) => !isRuleSection(s.title));
  const rules = [
    ...active.map((id) => ({ title: notices![id].title, blocks: flattenBody(parseTourBody(notices![id].body)), edit: 'go:notices' })),
    ...bodySections.filter((s) => isRuleSection(s.title)).map((s) => ({ ...s, edit: `tour/${slug}:#body` }))
  ];

  // 어드민이 답을 올린 물음 — 한국어만(lib/faq). 카카오톡 단추 바로 위에 놓는다. 전체는 /ko/faq
  const asked = showDetail && locale === 'ko' ? faqForTour(parseFaq(contentMap[FAQ_KEY]), slug) : [];

  // 이 투어에 걸린 행사 — 할인 금액은 여기와 예약에서만 보인다(2027-01-02 원님 결정)
  const event = locale === 'ko' ? eventForTour(liveEvents(parseEvents(contentMap[EVENTS_KEY]), jstDateKey()), slug) : undefined;

  // ── 요약 타일(값이 있는 것만) ──
  const age = detail.age.trim() || (() => {
    const r = extractAgeRange(detail.body);
    return r ? t('ageRange', r) : '';
  })();
  const facts: TourFact[] = showDetail
    ? ([
        detail.duration && { label: t('factDuration'), value: detail.duration },
        age && { label: t('factAge'), value: age },
        (times.length || detail.startNote) && {
          label: t('factStart'),
          value: times.length ? times.join(' · ') : detail.startNote,
          edit: times.length ? 'go:times' : undefined
        },
        detail.people && { label: t('factPeople'), value: detail.people },
        // 장수는 적지 않고 모든 투어가 "포함"으로 같다(2026-12-31 원님)
        hasFreePhotos(base.included) && { label: t('factPhotos'), value: t('photoIncluded'), edit: `tour/${slug}:#included` }
      ].filter(Boolean) as TourFact[])
    : [];

  const booking: BookingInfo = {
    slug,
    pricing: {
      priceMode: base.priceMode,
      pricePerPerson: base.pricePerPerson,
      priceSolo: base.priceSolo,
      priceTiers: base.priceTiers
    },
    priceText: showDetail ? detail.price : '',
    classPrices: showDetail ? classPrices : null,
    hasClasses: showClasses,
    options,
    times,
    startNote: showDetail ? detail.startNote : '',
    rate: rate?.live ? rate.jpyKrw : null,
    kakaoUrl: site.contact.kakaoChannel
  };

  // 모바일·태블릿 섹션 탭 — 실제로 보이는 섹션만(맨 앞 '개요'는 컴포넌트 호출부에서 추가)
  const toc = [
    fishingClasses && { id: 'class', label: t('classTitle') },
    options.length > 0 && { id: 'option', label: t('optionTitle') },
    showDetail && steps.length > 0 && { id: 'steps', label: t('stepsTitle') },
    showDetail && included.length > 0 && { id: 'included', label: t('includesTitle') },
    ...mainSections.map((s, i) => ({ id: `s${i}`, label: s.title })),
    rules.length > 0 && { id: 'rules', label: t('rulesTitle') },
    asked.length > 0 && { id: 'asked', label: tNav('faq') }
  ].filter(Boolean) as { id: string; label: string }[];

  // 구조화 데이터(공개 투어만) — 이름·요약·사진·가격. 시작 가격은 예약 카드와 같은 규칙(1인·배 요금 숫자 →
  // 없으면 가격 문장의 첫 금액), 문장은 화면 그대로. 요트·낚시는 숫자 없이 "상담 요망"(2026-11-18 원님 결정).
  const tourJsonLd = showDetail
    ? touristTripJsonLd({
        locale,
        slug,
        name: tourName,
        description: detail.summary,
        images,
        offer: tourOffer({
          locale,
          url: `${site.url}/${locale}/tours/${slug}`,
          amount: startingPrice(base) ?? firstYenAmount(base.price),
          text: detail.price,
          consult: entry.categoryId === 'fishing' || entry.categoryId === 'yacht'
        })
      })
    : null;

  return (
    <article>
      {tourJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(tourJsonLd) }} />
      )}
      <TourBookingProvider options={options}>
        <div className="tour">
          <div className="min-w-0">
            <header id="overview" className="on-water scroll-mt-[calc(var(--bar)+70px)]">
              <nav aria-label={t('crumbLabel')} className="crumb">
                <Link href="/#activities">{categoryName}</Link>
              </nav>
              <h1>{tourName}</h1>
              {showDetail && detail.summary && <p className="lead" data-edit={`tour/${slug}:summary`}>{detail.summary}</p>}
            </header>

            {showDetail && images.length > 0 && <TourGallery images={images} alt={tourName} edit={`tour/${slug}:images.`} />}

            <div data-edit={`tour/${slug}:#facts`}>
              <TourFacts facts={facts} />
            </div>

            {toc.length >= 2 && (
              <TourSectionNav items={[{ id: 'overview', label: t('tocOverview') }, ...toc]} label={t('tocLabel')} />
            )}

            {parsed.intro.length > 0 && (
              <div className="mt-9" data-edit={`tour/${slug}:#body`}>
                <TourBlocks blocks={parsed.intro} />
              </div>
            )}

            {fishingClasses && (
              <>
                <SectionTitle id="class">{t('classPick')}</SectionTitle>
                <div data-edit="go:classes">
                  <TourClassCards classes={fishingClasses} classPrices={booking.classPrices} priceEdit={`tour/${slug}:#price`} />
                </div>
              </>
            )}

            {options.length > 0 && (
              <>
                <SectionTitle id="option">{t('optionPick')}</SectionTitle>
                <div data-edit={`tour/${slug}:#price`}>
                  <TourOptionCards options={options} />
                </div>
              </>
            )}

            {showDetail && steps.length > 0 && (
              <>
                <SectionTitle id="steps">{t('stepsTitle')}</SectionTitle>
                <div data-edit={`tour/${slug}:#steps`}>
                  <TourSteps steps={steps} />
                </div>
              </>
            )}

            {showDetail && included.length > 0 && (
              <>
                <SectionTitle id="included">{t('includesTitle')}</SectionTitle>
                <ul className="rows two" data-panel data-edit={`tour/${slug}:#included`}>
                  {included.map((it) => (
                    <li key={it}>
                      <span className="flex items-center gap-3.5 font-extrabold">
                        <Icon name="check" className="h-5 w-5 shrink-0 text-fog" strokeWidth={3} />
                        {it}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {mainSections.map((s, i) => (
              <section key={`${i}-${s.title}`} data-edit={`tour/${slug}:#body`}>
                <SectionTitle id={`s${i}`}>{s.title}</SectionTitle>
                <TourBlocks blocks={s.blocks} />
              </section>
            ))}

            {rules.length > 0 && (
              <>
                <SectionTitle id="rules">{t('rulesTitle')}</SectionTitle>
                <div className="rules" data-panel>
                  {rules.map((r, i) => (
                    <details key={`${i}-${r.title}`} open={i === 0} className="group" data-edit={r.edit}>
                      <summary>
                        {r.title}
                        <Icon name="chevron" className="h-6 w-6 shrink-0 transition-transform group-open:rotate-180" strokeWidth={2.6} />
                      </summary>
                      <div className="in">
                        <TourBlocks blocks={r.blocks} />
                      </div>
                    </details>
                  ))}
                </div>
              </>
            )}

            {!showDetail && <p className="on-water mt-8 text-[17px] leading-relaxed">{t('preparing')}</p>}
          </div>

          <aside id="book" aria-label={t('bookAside')} className="tour-book" data-edit={`tour/${slug}:#price`}>
            <BookingCard info={booking} event={event} asked={asked.map(({ ask, answer }) => ({ ask, answer }))} />
          </aside>
        </div>
        <MobileBookBar info={booking} />
      </TourBookingProvider>
    </article>
  );
}
