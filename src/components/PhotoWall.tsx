'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import PhotoLightbox from './PhotoLightbox';

export type WallPhoto = { src: string; caption?: string };

/** 사진 벽 — 홈 갤러리·갤러리 화면 공용. 누르면 크게 보고 옆으로 넘긴다. */
export default function PhotoWall({ photos, captions = false }: { photos: WallPhoto[]; captions?: boolean }) {
  const t = useTranslations('tourDetail');
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <div className={captions ? 'pics captions' : 'pics'} data-panel>
        {photos.map((p, i) => (
          <button key={`${i}-${p.src}`} type="button" onClick={() => setOpen(i)} aria-label={t('galleryOpenNth', { num: i + 1 })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} alt={p.caption ?? ''} loading="lazy" decoding="async" />
            {captions && p.caption && <span className="cap">{p.caption}</span>}
          </button>
        ))}
      </div>
      <PhotoLightbox
        photos={photos.map((p) => ({ src: p.src, alt: p.caption ?? '' }))}
        index={open}
        onChange={setOpen}
        onClose={() => setOpen(null)}
        labels={{ dialog: t('galleryDialog'), close: t('galleryClose'), prev: t('prevPhoto'), next: t('nextPhoto') }}
      />
    </>
  );
}
