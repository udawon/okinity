'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { site } from '@/config/site.config';
import { getTourCatalogEntry, TOUR_NAME_NAV_KEY } from '@/lib/tour';
import PhotoLightbox from '../PhotoLightbox';
import { FINALE, LEAD, MOMENTS, STORIES, type Moment } from './moment-photos';

export type FreePhotos = { count: number; tours: string } | null;

/**
 * 인생샷 — SNS에 올릴 한 장을 찾는 손님에게 가장 먼저 건네는 이야기(2026-12-26 원님).
 * 실제 손님 사진과, 어드민에 적힌 만큼만 약속한다(무료 장수는 투어 포함 사항에서 읽는다).
 * 사진을 누르면 크게, 아래 이름을 누르면 그 투어로.
 */
export default function Moments({ free }: { free: FreePhotos }) {
  const t = useTranslations('ocean');
  const tNav = useTranslations('nav');
  const tGallery = useTranslations('tourDetail');
  const [open, setOpen] = useState<number | null>(null);
  const nameOf = (slug: string) => (TOUR_NAME_NAV_KEY[slug] ? tNav(TOUR_NAME_NAV_KEY[slug]) : (getTourCatalogEntry(slug)?.name ?? ''));

  const photo = (m: Moment, sizes: string) => {
    const i = MOMENTS.indexOf(m);
    return (
      <figure key={m.id} className={`m ${m.id}`}>
        <button type="button" data-panel onClick={() => setOpen(i)} aria-label={tGallery('galleryOpenNth', { num: i + 1 })}>
          <picture>
            {m.phone && <source media="(max-width: 860px)" srcSet={`/moments/${m.phone}.webp`} />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/moments/${m.id}.webp`}
              srcSet={`/moments/${m.id}-s.webp ${m.sw}w, /moments/${m.id}.webp ${m.w}w`}
              sizes={sizes}
              width={m.w}
              height={m.h}
              alt={t('momentAlt', { tour: nameOf(m.tour) })}
              loading="lazy"
              decoding="async"
            />
          </picture>
        </button>
        <figcaption className="on-water">
          <Link href={`/tours/${m.tour}`}>{nameOf(m.tour)}</Link>
        </figcaption>
      </figure>
    );
  };

  return (
    <section id="moments" className="moments" data-open-sea>
      <div className="say on-water">
        <h2>{t('momentsTitle')}</h2>
        <p>{t('momentsDesc')}</p>
      </div>
      {LEAD.map((m) => photo(m, '(max-width: 860px) 92vw, 50vw'))}
      <div className="stories">{STORIES.map((m) => photo(m, '(max-width: 860px) 66vw, 24vw'))}</div>
      <div className="promise on-water">
        <dl>
          {free && (
            <div>
              <dt>{t('photoFreeTitle', { n: free.count })}</dt>
              <dd>{t('photoFreeDesc', { tours: free.tours })}</dd>
            </div>
          )}
          <div>
            <dt>{t('photoOriginalTitle')}</dt>
            <dd>{t('photoOriginalDesc')}</dd>
          </div>
          <div>
            <dt>{t('photoPremiumTitle')}</dt>
            <dd>{t('photoPremiumDesc')}</dd>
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
        photos={MOMENTS.map((m) => ({ src: `/moments/${m.id}.webp`, alt: t('momentAlt', { tour: nameOf(m.tour) }) }))}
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
