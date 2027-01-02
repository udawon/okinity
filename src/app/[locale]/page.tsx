import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { site } from '@/config/site.config';
import { localeAlternates } from '@/lib/seo';
import { businessJsonLd, jsonLdHtml, representativePerson } from '@/lib/structured-data';
import { getSchedule, type ScheduleItem } from '@/lib/content';
import { normalizeScheduleItems } from '@/lib/schedule-range';
import { getGoogleReviews, googleReviewMax } from '@/lib/google-reviews';
import { getSiteContentMap, tourDocsIn, CONTENT_KEYS } from '@/lib/site-content';
import { isTourPublished, resolveTourDetail, reserveOptionsFor, TOUR_CATALOG, TOUR_NAME_NAV_KEY } from '@/lib/tour';
import { tourBrief } from '@/lib/tour-brief';
import { parseTourTimes } from '@/lib/tour-times';
import { coverOf, parseBlogItems, publishedSorted, HOME_BLOG_LIMIT } from '@/lib/blog';
import {
  HOME_CONTENT_KEYS,
  parseHomeTestimonials,
  parseHomeAssurances,
  parseHomeTourCopy,
  homeTextDoc,
  nonEmpty,
  ownBackdropUrl
} from '@/lib/home-content';
import { HOME_MOMENTS_KEY, parseHomeMoments } from '@/lib/home-moments';
import OceanHome, { type HomeContent } from '@/components/OceanHome';
import { cdnMedia, mediaKind } from '@/lib/media';
import { EVENTS_KEY, liveEvents, parseEvents } from '@/lib/events';
import { jstDateKey } from '@/lib/visit-key';
import { LiveEvents } from '@/components/event/live-events';

// 어드민 편집(블로그·일정)을 즉시 반영하기 위해 동적 렌더링.
// (Supabase 미설정 시에도 오버라이드 조회는 빈 객체라 비용 거의 없음)
export const dynamic = 'force-dynamic';

// 홈은 브랜드 검색의 대표 페이지 — 다국어 canonical/hreflang를 명시해 구글에
// ko/en/ja가 같은 페이지의 언어 변형임을 알린다(중복 색인 방지·다국어 신호).
export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: localeAlternates(locale, '') };
}

/**
 * 홈 — 하나로 이어지는 바다(OceanHome). 투어 5종 + 안심 + 블로그·갤러리·후기·예약.
 * 블로그/일정은 어드민 오버라이드 + md/json, 가격·시간·나이는 투어 상세 저장본에서.
 */
export default async function HomePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const tSchedule = await getTranslations('schedule');
  const tFooter = await getTranslations('footer');
  const overrides = await getSiteContentMap();

  // 블로그("오늘의 오키니티") — 공개글 최신순. 한국어 콘텐츠 전용이라 EN/JA 홈에서는 섹션 숨김.
  const posts =
    locale === 'ko'
      ? publishedSorted(parseBlogItems(overrides[CONTENT_KEYS.blog]?.items))
          .slice(0, HOME_BLOG_LIMIT)
          // 홈은 표지·날짜·제목만 쓴다 — 본문은 내려보내지 않는다.
          .map((p) => ({ ...p, thumbnail: coverOf(p), blocks: [] }))
      : [];

  // 일정표 — 어드민이 지정한 일정/휴무만(확정 예약은 공개 일정표에 연동하지 않음).
  // 과거 저장분(구 status 체계)은 normalize에서 현재 구분으로 변환된다.
  const scheduleOverride = overrides[CONTENT_KEYS.schedule]?.items;
  const scheduleItems: ScheduleItem[] = Array.isArray(scheduleOverride)
    ? normalizeScheduleItems(scheduleOverride)
    : getSchedule();

  const schedule = {
    items: scheduleItems,
    statusLabel: {
      tour: tSchedule('kindTour'),
      special: tSchedule('kindSpecial'),
      blocked: tSchedule('kindBlocked')
    }
  };

  // 투어별 가능 시간대(어드민 설정) — 홈 예약 섹션 폼의 시간대 선택지.
  const tourTimes = parseTourTimes(overrides[CONTENT_KEYS.tourTimes]);
  // 투어별 선택 옵션 — /reserve 와 같은 규칙(홈에서 예약해도 일반/프라이빗 등을 고르게).
  const tourDocs = tourDocsIn(overrides, locale);
  const tourOptions = reserveOptionsFor(tourDocs);
  // 인생샷 구역의 무료 사진 장수 — 어드민 투어 상세에서 그대로(lib/tour-brief). 고치면 바로 반영된다.
  const briefs = Object.fromEntries(
    TOUR_CATALOG.map(({ slug }) => [slug, tourBrief(slug, resolveTourDetail(slug, tourDocs(slug).base ?? null))])
  );

  // 어드민 편집 가능한 미디어(배경영상·투어 카드·갤러리). 비우면 기본값 사용.
  // 배경 미디어·숨김 여부는 언어 공통(한국어 저장본), 문구는 이 언어 저장본(EN/JA 는 자동 번역본).
  type HeroDoc = {
    mediaUrl?: string;
    mediaType?: string;
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    badge1?: string;
    badge2?: string;
    badge3?: string;
    ctaReserve?: string;
    ctaExplore?: string;
    hideEyebrow?: boolean;
    hideSubtitle?: boolean;
    hideBadges?: boolean;
  };
  const heroOv = overrides[CONTENT_KEYS.hero] as HeroDoc | undefined;
  const heroText = homeTextDoc(overrides, CONTENT_KEYS.hero, locale) as HeroDoc | undefined;
  const galleryItems = overrides[CONTENT_KEYS.gallery]?.items;
  const galleryImages = Array.isArray(galleryItems)
    ? (galleryItems as { image?: string }[]).map((g) => cdnMedia(g.image)).filter(Boolean)
    : undefined;
  const tourImagesOv = overrides[CONTENT_KEYS.homeTours]?.images;
  const tourImages =
    tourImagesOv && typeof tourImagesOv === 'object'
      ? Object.fromEntries(
          Object.entries(tourImagesOv as Record<string, string>).map(([k, v]) => [k, cdnMedia(v)])
        )
      : undefined;

  // 홈 문구(Hero·투어 카드·신뢰 영역)는 운영자가 한국어로 입력하고, 저장하면 EN/JA 번역본이 자동으로
  // 만들어진다(lib/content-sync). EN/JA 는 번역본이 있을 때만 적용하고, 없으면 i18n 기본 문구(ocean 네임스페이스).
  // 배경 영상/이미지(media.hero)는 텍스트가 아니므로 전 로케일 공통 적용.
  const isDefaultLocale = locale === routing.defaultLocale;
  const ownBackdrop = ownBackdropUrl(heroOv?.mediaUrl);
  const media = {
    hero: ownBackdrop
      ? { url: cdnMedia(ownBackdrop), type: mediaKind(ownBackdrop, heroOv?.mediaType) } // 종류는 파일 확장자 우선
      : undefined,
    heroText: heroText
      ? { eyebrow: heroText.eyebrow, title: heroText.title, subtitle: heroText.subtitle }
      : undefined,
    // 표시/숨김은 구조적 결정이라 전 로케일 공통 적용(배경 미디어와 동일).
    heroHide: {
      eyebrow: !!heroOv?.hideEyebrow,
      subtitle: !!heroOv?.hideSubtitle,
      badges: !!heroOv?.hideBadges
    },
    gallery: galleryImages,
    // 인생샷 — 사진은 언어 공통, 글은 이 언어 저장본
    moments: { ...parseHomeMoments(homeTextDoc(overrides, HOME_MOMENTS_KEY, locale)), photos: parseHomeMoments(overrides[HOME_MOMENTS_KEY]).photos },
    tours: tourImages
  };

  // 섹션 텍스트 오버라이드(Hero 배지/CTA·투어카피·신뢰) — 이 언어 저장본(EN/JA 는 자동 번역본, 없으면 i18n).
  // 후기는 손님이 쓴 글이라 번역하지 않고 한국어 홈에만 적용.
  const content: HomeContent = {
    heroExtra: {
      badges: [heroText?.badge1, heroText?.badge2, heroText?.badge3]
        .map(nonEmpty)
        .filter((b): b is string => !!b),
      ctaReserve: nonEmpty(heroText?.ctaReserve),
      ctaExplore: nonEmpty(heroText?.ctaExplore)
    },
    tours: parseHomeTourCopy(homeTextDoc(overrides, HOME_CONTENT_KEYS.tourCopy, locale)),
    assurances: parseHomeAssurances(homeTextDoc(overrides, HOME_CONTENT_KEYS.assurances, locale)),
    testimonials: isDefaultLocale ? parseHomeTestimonials(overrides[HOME_CONTENT_KEYS.testimonials]) : undefined
  };

  // 구조화 데이터(JSON-LD) — 업체(구글 지도와 같은 분류·연결, 언어별 설명) + 공개 투어 목록 + 대표.
  // 투어 목록의 @id 는 투어 상세 구조화 데이터와 같아 AI 가 "이 업체의 상품"으로 묶는다(lib/structured-data).
  const tMeta = await getTranslations('meta');
  const tNav = await getTranslations('nav');
  const publishedTours = TOUR_CATALOG.filter((e) =>
    isTourPublished(resolveTourDetail(e.slug, overrides[CONTENT_KEYS.tour(e.slug)] ?? null))
  ).map((e) => ({ slug: e.slug, name: TOUR_NAME_NAV_KEY[e.slug] ? tNav(TOUR_NAME_NAV_KEY[e.slug]) : e.name }));
  const business = businessJsonLd({ locale, description: tMeta('description'), tours: publishedTours });
  // 대표 — 한국·일본 이름이 같은 사람임을 연결(블로그 작성자와 같은 @id).
  const representative = representativePerson(locale, tFooter('representative'));
  const jsonLd = { '@context': 'https://schema.org', '@graph': [business, representative] };

  // 구글맵 후기 — 별점 높은 순으로. 키 미설정/실패 시 null(기존 후기 표시).
  const googleReviews = await getGoogleReviews(locale, googleReviewMax(locale));

  // 시즌 행사는 한국어 화면에만
  const events = locale === 'ko' ? liveEvents(parseEvents(overrides[EVENTS_KEY]), jstDateKey()) : [];

  return (
    <LiveEvents events={events}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />
      <OceanHome
        posts={posts}
        locale={locale}
        schedule={schedule}
        media={media}
        content={content}
        briefs={briefs}
        googleReviews={googleReviews}
        tourTimes={tourTimes}
        tourOptions={tourOptions}
      />
    </LiveEvents>
  );
}
