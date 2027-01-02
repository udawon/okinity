'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { TOUR_NAME_NAV_KEY } from '@/lib/tour';
import { sharedPhotoCount, type TourBrief } from '@/lib/tour-brief';
import type { BlogPost } from '@/lib/blog';
import type { HomeTestimonials, HomeAssurances, HomeTourCopy } from '@/lib/home-content';
import { withoutSwipeHint } from '@/lib/home-content';
import type { HomeMoments } from '@/lib/home-moments';
import type { ScheduleItem } from '@/lib/content';
import type { GoogleReviewsData } from '@/lib/google-reviews';
import type { ReserveOption } from '@/lib/tour-options';
import LogRow from './LogRow';
import ReservePlanner from './ReservePlanner';
import PhotoWall from './PhotoWall';
import HomeInvite from './event/HomeInvite';
import { useLiveEvents } from './event/live-events';
import HeroFilm from './home/HeroFilm';
import Moments, { type FreePhotos } from './home/Moments';
import TourBelt, { type BeltRow } from './home/TourBelt';
import VoiceText from './home/VoiceText';
import { ACTIVITIES, ASSURANCES, GALLERY, HERO_DEFAULTS } from './ocean-home-data';

/**
 * 홈 — 하나로 이어지는 바다(2026-12).
 * 순서: 첫 화면(거북이) → 손님 사진 → 투어 다섯 가지 → 안심 → 블로그 → 갤러리 → 후기 → 예약.
 * 바다는 components/sea 가 레이아웃에서 한 번만 그린다. 여기서는 그 위에 놓일 것만 놓는다.
 *  - data-open-sea : 판이 없는 바다. 물고기가 지나가고 위쪽 띠가 숨는다.
 *  - data-sea-floor: 바닥에 닿는 구역(예약). 이 구역이 올라올 때 바닥이 떠오른다.
 *  - data-hide-book: 예약 버튼이 이미 보이거나 가격을 읽는 곳 — 떠 있는 예약 버튼을 비킨다.
 *
 * 'use client'인 까닭: 서버 컴포넌트로 두면 구역이 조각($L…)으로 나뉘어 늦게 도착하는데,
 * 그 조각을 바로 품은 <div>에서 React 19.2가 화면을 두 번 맞추다 드물게 #418을 낸다
 * (replaySuspendedUnitOfWork). 한 덩어리로 내려보내면 생기지 않는다.
 */

type ScheduleData = {
  items: ScheduleItem[];
  statusLabel: Record<ScheduleItem['status'], string>;
};

export type HomeMedia = {
  /** 첫 화면 바탕(어드민 hero 키): 직접 올린 사진·영상만. 사이트에 들어 있던 기본 영상이면 undefined */
  hero?: { url: string; type: 'image' | 'video' };
  /** 첫 화면 글(어드민 hero 키): 비우면 기본값 */
  heroText?: { eyebrow?: string; title?: string; subtitle?: string };
  /** 첫 화면 영역 숨김(어드민 hero 키, 전 언어 공통) */
  heroHide?: { eyebrow?: boolean; subtitle?: boolean; badges?: boolean };
  /** 투어 사진(어드민 home_tours 키): { [activityId]: url } */
  tours?: Record<string, string>;
  /** 갤러리 사진(어드민 gallery 키) */
  gallery?: string[];
  /** 인생샷 사진·글(어드민 home_moments 키) */
  moments?: HomeMoments;
};

/** 홈 문구 어드민 오버라이드. 비면 i18n 기본값 사용. */
export type HomeContent = {
  heroExtra?: { badges?: string[]; ctaReserve?: string; ctaExplore?: string };
  tours?: HomeTourCopy;
  assurances?: HomeAssurances;
  testimonials?: HomeTestimonials;
};

function Hero({
  text,
  extra,
  hide,
  media
}: {
  text?: HomeMedia['heroText'];
  extra?: HomeContent['heroExtra'];
  hide?: HomeMedia['heroHide'];
  media?: HomeMedia['hero'];
}) {
  const t = useTranslations('ocean');
  const [event] = useLiveEvents();
  const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
  const title = lines(text?.title?.trim() || `${t('heroTitle1')}\n${t('heroTitle2')}`);
  const subtitle = lines(text?.subtitle?.trim() || `${t('heroSubtitle1')}\n${t('heroSubtitle2')}`);
  // 기본 영문 문구는 새 첫 화면에서 쓰지 않는다. 어드민에서 다른 글을 적으면 보인다.
  const eyebrow = text?.eyebrow?.trim();
  const showEyebrow = !hide?.eyebrow && !!eyebrow && eyebrow !== HERO_DEFAULTS.eyebrow;
  const badges = extra?.badges?.length ? extra.badges : [t('badge1'), t('badge2'), t('badge3')];

  return (
    <section className="hero on-water" data-open-sea data-hide-book data-edit="hero:mediaUrl">
      <HeroFilm media={media ?? null} />
      <div className="words">
        {showEyebrow && <p data-edit="hero:eyebrow" className="mb-3 text-[17px] font-extrabold">{eyebrow}</p>}
        <h1 data-edit="hero:title">
          {title.map((line, i) => (
            <span key={i} className="block">
              {line}
            </span>
          ))}
        </h1>
        {!hide?.subtitle && (
          <p className="lead phrase" data-edit="hero:subtitle">
            {subtitle.map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
          </p>
        )}
        {!hide?.badges && (
          <p className="mt-3 text-[16px] font-extrabold" data-edit="go:badges">
            {badges.join('  ·  ')}
          </p>
        )}
      </div>
      <div className="btns">
        <Link href="/reserve" className="go" data-edit="hero:ctaReserve">
          {extra?.ctaReserve?.trim() || t('ctaReserve')}
        </Link>
        <a href="#activities" className="go go-alt" data-edit="hero:ctaExplore">
          {extra?.ctaExplore?.trim() || t('ctaExplore')}
        </a>
      </div>
      {event && <HomeInvite event={event} />}
    </section>
  );
}

function Tours({
  copy,
  images
}: {
  copy?: HomeTourCopy;
  images?: Record<string, string>;
}) {
  const t = useTranslations('ocean');
  const tNav = useTranslations('nav');
  const intro = copy?.sectionIntro?.trim() || t('activitiesIntro');

  const rows: BeltRow[] = ACTIVITIES.map((a) => {
    const c = copy?.cards?.[a.id];
    const name = c?.title?.trim() || tNav(a.id);
    return {
      id: a.id,
      name,
      tagline: c?.tagline?.trim() || t(`tagline.${a.id}`),
      desc: c?.desc?.trim() || t(`desc.${a.id}`),
      image: images?.[a.id]?.trim() || a.image,
      imageAlt: t('cardAlt', { name }),
      tours: a.tours.map((x) => ({
        slug: x.slug,
        name: TOUR_NAME_NAV_KEY[x.slug] ? tNav(TOUR_NAME_NAV_KEY[x.slug]) : x.name
      }))
    };
  });

  return (
    <section id="activities" className="zone scroll-mt-0" data-hide-book>
      <Head
        title={(copy?.sectionTitle?.trim() || t('activitiesTitle')).replace(/ +\n/g, '\n')}
        // "옆으로 넘겨서…"는 예전 카드 방식 안내라 새 화면에서는 보이지 않게 한다
        intro={withoutSwipeHint(intro) || undefined}
        edit={['card:sectionTitle', 'card:sectionIntro']}
      />
      <TourBelt rows={rows} />
    </section>
  );
}

/** edit: 어드민 "눌러서 고치기"의 이름표 — [제목, 소개] */
function Head({ title, intro, action, edit = [] }: { title: string; intro?: string; action?: ReactNode; edit?: string[] }) {
  return (
    <div className="head">
      <div className="on-water">
        <h2 data-edit={edit[0]}>{title}</h2>
        {intro && <p data-edit={edit[1]}>{intro}</p>}
      </div>
      {action}
    </div>
  );
}

function Assurance({ data }: { data?: HomeAssurances }) {
  const t = useTranslations('ocean');
  return (
    <section className="zone">
      <Head title={data?.sectionTitle?.trim() || t('assuranceTitle')} edit={['assure:sectionTitle']} />
      {/* 누를 것이 없는 글이라 판 없이 물 위에 바로 놓는다 */}
      <div className="why on-water">
        {ASSURANCES.map((a, i) => (
          <div key={a.title}>
            <h3 data-edit={`assure:items.${i}.title`}>{data?.items?.[i]?.title?.trim() || t(`assurance${i + 1}Title`)}</h3>
            <p data-edit={`assure:items.${i}.desc`}>{data?.items?.[i]?.desc?.trim() || t(`assurance${i + 1}Desc`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Blog({ posts }: { posts: BlogPost[] }) {
  const t = useTranslations('ocean');
  const tBlog = useTranslations('blog');
  return (
    <section className="zone">
      <Head
        title={tBlog('sectionTitle')}
        intro={tBlog('sectionIntro')}
        action={
          <Link href="/blog" className="more">
            {posts.length ? t('blogViewAll') : t('blogEmptyCta')}
          </Link>
        }
      />
      {posts.length ? (
        <div className="face log posts" data-panel>
          {posts.map((p) => (
            <LogRow key={p.id} post={p} />
          ))}
        </div>
      ) : (
        <p className="on-water text-[17px]">{t('blogEmpty')}</p>
      )}
    </section>
  );
}

function Gallery({ images }: { images?: string[] }) {
  const t = useTranslations('ocean');
  const list = images?.length ? images : GALLERY;
  return (
    <section className="zone">
      <Head
        title={t('galleryTitle')}
        action={
          <Link href="/gallery" className="more">
            {t('galleryViewAll')}
          </Link>
        }
      />
      <PhotoWall photos={list.map((src) => ({ src }))} edit />
    </section>
  );
}

function Voices({ data, google }: { data?: HomeTestimonials; google?: GoogleReviewsData | null }) {
  const t = useTranslations('ocean');
  // 우선순위: 구글맵 후기(연동 시) → 어드민에 입력한 실제 후기(한국어 홈만). 둘 다 없으면 구역을 숨긴다 —
  // 샘플 후기는 실제 후기처럼 보이면 안 되므로(허위 후기) 쓰지 않는다.
  const own = (data?.items ?? []).filter((it) => it.quote?.trim() || it.name?.trim());
  const reviews = google?.reviews ?? [];
  if (!reviews.length && !own.length) return null;
  const title = data?.sectionTitle?.trim() || t('testimonialsTitle');
  return (
    <section className="zone" data-edit="go:reviews">
      <Head title={title} />
      <div className="on-water">
        {google && reviews.length > 0 ? (
          <div className="voices" data-four={reviews.length === 4 || undefined}>
            <div className="score">
              <div>
                <p className="text-[17px]">{t('googleReviewCount', { count: google.count })}</p>
                <div className="num">{google.rating.toFixed(1)}</div>
              </div>
              {google.placeUri && (
                <a href={google.placeUri} target="_blank" rel="noopener noreferrer">
                  {t('googleSeeAll')}
                </a>
              )}
            </div>
            {reviews.map((r, i) => (
              <figure key={i} className="r">
                <Stars n={r.rating} />
                <VoiceText text={r.text} />
                <figcaption className="who">
                  {r.authorPhoto && (
                    // eslint-disable-next-line @next/next/no-img-element -- 외부(구글) 프로필 이미지
                    <img src={r.authorPhoto} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-9 w-9 rounded-full" />
                  )}
                  <a href={r.reviewUri ?? r.authorUri} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate">
                    {r.authorName}
                  </a>
                  <span className="shrink-0">{r.relativeTime}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="voices plain">
            {own.map((it, i) => (
              <figure key={i} className="r">
                <VoiceText text={it.quote} />
                <figcaption className="who">
                  <b>
                    {it.name}
                    {it.city ? ` · ${it.city}` : ''}
                  </b>
                  <span>{it.tour}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
      {/* 정책: 출처(Google) 명시 + 필터 기준 공지 */}
      {google && reviews.length > 0 && (
        <p className="on-water mt-3.5 px-1.5 text-[14px]">{t('googleFilterNote', { min: google.minRating })}</p>
      )}
    </section>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="flex gap-0.5 text-white" role="img" aria-label={`${n} / 5`}>
      {Array.from({ length: n }).map((_, i) => (
        <svg key={i} className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="m12 2 2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 7.1-1.01L12 2Z" />
        </svg>
      ))}
    </span>
  );
}

/** 투어 이름 잇기 — 한국어는 가운뎃점, 영어·일본어는 문장 속에서 읽히게(Snorkeling and Scuba Diving · A、B). */
const joinNames = (names: string[], locale: string) =>
  locale === 'ko' ? names.join(' · ') : new Intl.ListFormat(locale, { type: 'conjunction' }).format(names);

export default function OceanHome({
  posts,
  locale,
  schedule,
  media,
  content,
  briefs,
  googleReviews,
  tourTimes,
  tourOptions
}: {
  posts: BlogPost[];
  locale: string;
  schedule: ScheduleData;
  media?: HomeMedia;
  content?: HomeContent;
  /** 투어별 무료 사진 요약(slug → 요약) — 어드민 투어 상세에서 뽑은 값. 가격은 홈에 싣지 않는다 */
  briefs: Record<string, TourBrief>;
  googleReviews?: GoogleReviewsData | null;
  tourTimes?: Record<string, string[]>;
  tourOptions?: Record<string, ReserveOption[]>;
}) {
  const t = useTranslations('ocean');
  const tNav = useTranslations('nav');
  // 무료 수중사진이 들어 있는 투어 묶음 — 어드민 포함 사항에 적힌 만큼만 말한다
  const withPhotos = ACTIVITIES.map((a) => ({
    name: content?.tours?.cards?.[a.id]?.title?.trim() || tNav(a.id),
    count: sharedPhotoCount(a.tours.map((x) => briefs[x.slug]).filter(Boolean))
  })).filter((a): a is { name: string; count: number } => a.count != null);
  const free: FreePhotos = withPhotos.length
    ? { count: Math.min(...withPhotos.map((a) => a.count)), tours: joinNames(withPhotos.map((a) => a.name), locale) }
    : null;
  return (
    <>
      <Hero
        text={media?.heroText}
        extra={content?.heroExtra}
        hide={media?.heroHide}
        media={media?.hero}
      />
      <Moments free={free} data={media?.moments} />
      <Tours copy={content?.tours} images={media?.tours} />
      <section className="open-sea" data-open-sea aria-hidden />
      <Assurance data={content?.assurances} />
      {/* 블로그는 한국어 콘텐츠 전용 — 글이 없으면(EN/JA 홈 포함) 구역 자체를 숨긴다. ko는 빈 상태 노출 유지. */}
      {(locale === 'ko' || posts.length > 0) && <Blog posts={posts} />}
      <section className="open-sea long" data-open-sea aria-hidden />
      <Gallery images={media?.gallery} />
      <Voices data={content?.testimonials} google={googleReviews} />
      <section className="zone !pt-[78svh]" data-sea-floor data-hide-book data-edit="go:schedule">
        <div className="absolute inset-x-0 top-0 h-[74svh]" data-open-sea aria-hidden />
        <Head title={t('reserveTitle')} intro={t('reserveIntro')} />
        <ReservePlanner
          items={schedule.items}
          locale={locale}
          statusLabel={schedule.statusLabel}
          tourTimes={tourTimes}
          tourOptions={tourOptions}
        />
      </section>
    </>
  );
}
