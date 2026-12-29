'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import Photo from '@/components/Photo';

export type BeltRow = {
  id: string;
  name: string;
  tagline: string;
  desc: string;
  image: string;
  imageAlt: string;
  /** 대표 소요 시간 글(없으면 빈 값) */
  duration: string;
  /** 무료 사진 안내(없으면 빈 값) */
  photos: string;
  tours: { slug: string; name: string }[];
};

/**
 * 투어 다섯 가지 — 사진이 먼저. 고른 사진이 넓어지며 설명과 투어가 나온다(PC 가로, 휴대폰 세로).
 * 가격은 홈에 적지 않는다(2026-12-26 원님 결정) — 투어 상세에서 본다.
 * 접힌 사진의 글도 문서에는 모두 들어 있다(검색·화면 낭독).
 */
export default function TourBelt({ rows }: { rows: BeltRow[] }) {
  const [open, setOpen] = useState<string | null>(rows[0]?.id ?? null);
  return (
    <ul className="belt" data-panel>
      {rows.map((r) => {
        const on = open === r.id;
        return (
          <li key={r.id} id={`tour-${r.id}`} className={on ? 'on' : undefined}>
            {/* 접힌 사진은 누르면 펼쳐진다 — 이름표(data-edit)는 펼친 것에만 */}
            <Photo data-edit={on ? `belt:images.${r.id}` : undefined} className="pic" src={r.image} alt={r.imageAlt} sizes="(max-width: 860px) 62vw, 60vw" loading="lazy" decoding="async" />
            <h3>
              <button
                type="button"
                className="bar"
                aria-expanded={on}
                aria-controls={`fold-${r.id}`}
                onClick={() => setOpen(r.id)}
              >
                <b data-edit={on ? `card:cards.${r.id}.title` : undefined}>{r.name}</b>
                {r.duration && <span className="t">{r.duration}</span>}
              </button>
            </h3>
            {/* data-nosnippet: 구글이 펼침 줄 문구를 검색 설명으로 발췌하지 않게(2026-08 스니펫 오염 대응) */}
            <div className="fold" id={`fold-${r.id}`} data-nosnippet="">
              <div>
                <p className="tag" data-edit={`card:cards.${r.id}.tagline`}>{r.tagline}</p>
                <p className="desc" data-edit={`card:cards.${r.id}.desc`}>{r.desc}</p>
                {r.photos && <p className="shot-tag">{r.photos}</p>}
                <div className="links">
                  {r.tours.map((t) => (
                    <Link key={t.slug} href={`/tours/${t.slug}`}>
                      {t.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
