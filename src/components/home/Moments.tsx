'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { site } from '@/config/site.config';
import { getTourCatalogEntry, TOUR_NAME_NAV_KEY } from '@/lib/tour';
import PhotoLightbox from '../PhotoLightbox';
import type { HomeMoments } from '@/lib/home-moments';
import { cdnMedia } from '@/lib/media';
import Photo from '../Photo';
import { FINALE, LEAD, MOMENTS, STORIES, type Moment } from './moment-photos';

export type FreePhotos = { count: number; tours: string } | null;

/**
 * 인생샷 — SNS에 올릴 한 장을 찾는 손님에게 가장 먼저 건네는 이야기(2026-12-26 원님).
 * 실제 손님 사진과, 어드민에 적힌 만큼만 약속한다(무료 장수는 투어 포함 사항에서 읽는다).
 * 사진을 누르면 크게, 아래 이름을 누르면 그 투어로.
 * 어드민에서 바꾼 사진·글(lib/home-moments)이 있으면 그 자리만 바뀐다. data-edit: 어드민 "눌러서 고치기"의 이름표.
 */
export default function Moments({ free, data }: { free: FreePhotos; data?: HomeMoments }) {
  const t = useTranslations('ocean');
  const tNav = useTranslations('nav');
  const tGallery = useTranslations('tourDetail');
  const [open, setOpen] = useState<number | null>(null);
  const nameOf = (slug: string) => (TOUR_NAME_NAV_KEY[slug] ? tNav(TOUR_NAME_NAV_KEY[slug]) : (getTourCatalogEntry(slug)?.name ?? ''));

  const ownOf = (m: Moment) => cdnMedia(data?.photos[m.id]?.url.trim());
  const tourOf = (m: Moment) => {
    const slug = data?.photos[m.id]?.tour;
    return slug && getTourCatalogEntry(slug) ? slug : m.tour;
  };
  const say = (own: string | undefined, key: string) => own?.trim() || t(key);

  const photo = (m: Moment, sizes: string) => {
    const i = MOMENTS.indexOf(m);
    const own = ownOf(m);
    const tour = tourOf(m);
    const alt = t('momentAlt', { tour: nameOf(tour) });
    return (
      <figure key={m.id} className={`m ${m.id}${own ? ' own' : ''}`} data-edit={`moments:photos.${m.id}.url`}>
        <button type="button" data-panel onClick={() => setOpen(i)} aria-label={`${alt}. ${tGallery('galleryOpenNth', { num: i + 1 })}`}>
          {own ? (
            <Photo src={own} alt={alt} sizes={sizes} width={m.w} height={m.h} loading="lazy" decoding="async" />
          ) : (
            <picture>
              {m.phone && <source media="(max-width: 860px)" srcSet={`/moments/${m.phone}.webp`} />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/moments/${m.id}.webp`}
                srcSet={`/moments/${m.id}-s.webp ${m.sw}w, /moments/${m.id}.webp ${m.w}w`}
                sizes={sizes}
                width={m.w}
                height={m.h}
                alt={alt}
                loading="lazy"
                decoding="async"
              />
            </picture>
          )}
        </button>
        <figcaption className="on-water">
          <Link href={`/tours/${tour}`}>{nameOf(tour)}</Link>
        </figcaption>
      </figure>
    );
  };

  return (
    <section id="moments" className="moments" data-open-sea>
      <div className="say on-water">
        <h2 data-edit="moments:title">{say(data?.title, 'momentsTitle')}</h2>
        <p data-edit="moments:desc">{say(data?.desc, 'momentsDesc')}</p>
      </div>
      {LEAD.map((m) => photo(m, '(max-width: 860px) 92vw, 50vw'))}
      <div className="stories">{STORIES.map((m) => photo(m, '(max-width: 860px) 66vw, 24vw'))}</div>
      <div className="promise on-water">
        <dl>
          {free && (
            <div data-edit="go:photos">
              <dt>{t('photoFreeTitle', { n: free.count })}</dt>
              <dd>{t('photoFreeDesc', { tours: free.tours })}</dd>
            </div>
          )}
          <div>
            <dt data-edit="moments:originalTitle">{say(data?.originalTitle, 'photoOriginalTitle')}</dt>
            <dd data-edit="moments:originalDesc">{say(data?.originalDesc, 'photoOriginalDesc')}</dd>
          </div>
          <div>
            <dt data-edit="moments:premiumTitle">{say(data?.premiumTitle, 'photoPremiumTitle')}</dt>
            <dd data-edit="moments:premiumDesc">{say(data?.premiumDesc, 'photoPremiumDesc')}</dd>
          </div>
        </dl>
        {site.contact.instagram && (
          <a className="more" href={site.contact.instagram} target="_blank" rel="noopener noreferrer">
            {t('momentsMore')}
          </a>
        )}
      </div>
      {photo(FINALE, '100vw')}
      <PhotoLightbox
        photos={MOMENTS.map((m) => ({ src: ownOf(m) || `/moments/${m.id}.webp`, alt: t('momentAlt', { tour: nameOf(tourOf(m)) }) }))}
        index={open}
        onChange={setOpen}
        onClose={() => setOpen(null)}
        labels={{
          dialog: tGallery('galleryDialog'),
          close: tGallery('galleryClose'),
          prev: tGallery('prevPhoto'),
          next: tGallery('nextPhoto')
        }}
      />
    </section>
  );
}
