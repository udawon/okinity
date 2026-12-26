'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { getTourCatalogEntry, TOUR_NAME_NAV_KEY } from '@/lib/tour';
import PhotoLightbox from '../PhotoLightbox';
import { MOMENTS } from './moment-photos';

/** 가라앉는 길에 만나는 손님 사진 — 이 바다에서 이렇게 찍힌다. 누르면 크게, 아래 이름을 누르면 그 투어로. */
export default function Moments() {
  const t = useTranslations('ocean');
  const tNav = useTranslations('nav');
  const tGallery = useTranslations('tourDetail');
  const [open, setOpen] = useState<number | null>(null);
  const nameOf = (slug: string) => (TOUR_NAME_NAV_KEY[slug] ? tNav(TOUR_NAME_NAV_KEY[slug]) : (getTourCatalogEntry(slug)?.name ?? ''));

  return (
    <section className="moments" data-open-sea>
      <div className="say on-water">
        <h2>{t('momentsTitle')}</h2>
        <p>{t('momentsDesc')}</p>
      </div>
      {MOMENTS.map((m, i) => (
        <figure key={m.id} className={`m ${m.id}`}>
          <button type="button" data-panel onClick={() => setOpen(i)} aria-label={tGallery('galleryOpenNth', { num: i + 1 })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/moments/${m.id}.webp`}
              srcSet={`/moments/${m.id}-s.webp ${m.sw}w, /moments/${m.id}.webp ${m.w}w`}
              sizes={m.id === 'cave-two' ? '100vw' : '(max-width: 860px) 92vw, 46vw'}
              width={m.w}
              height={m.h}
              alt={t('momentAlt', { tour: nameOf(m.tour) })}
              loading="lazy"
              decoding="async"
            />
          </button>
          <figcaption className="on-water">
            <Link href={`/tours/${m.tour}`}>{nameOf(m.tour)}</Link>
          </figcaption>
        </figure>
      ))}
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
