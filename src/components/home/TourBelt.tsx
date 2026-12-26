'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import Reading from '@/components/Reading';

export type BeltRow = {
  id: string;
  name: string;
  tagline: string;
  desc: string;
  image: string;
  imageAlt: string;
  /** 대표 가격 글(예: 6,000엔부터 / 가격 문의) */
  price: string;
  /** 대표 소요 시간 글(없으면 빈 값) */
  duration: string;
  tours: { slug: string; name: string; price: string }[];
};

/**
 * 투어 다섯 줄 — 줄마다 이름·시간·가격이 처음부터 보이고, 누른 줄만 펼쳐진다.
 * 접힌 줄의 글도 문서에는 모두 들어 있다(검색·화면 낭독).
 */
export default function TourBelt({ rows }: { rows: BeltRow[] }) {
  const [open, setOpen] = useState<string | null>(rows[0]?.id ?? null);
  return (
    <ul className="belt" data-panel>
      {rows.map((r) => {
        const on = open === r.id;
        return (
          <li key={r.id} id={`tour-${r.id}`} className={on ? 'on' : undefined}>
            <h3>
              <button
                type="button"
                className="bar"
                aria-expanded={on}
                aria-controls={`fold-${r.id}`}
                onClick={() => setOpen(on ? null : r.id)}
              >
                <span>
                  <b>{r.name}</b>
                  {r.duration && <span className="t">{r.duration}</span>}
                </span>
                <Reading value={r.price} />
              </button>
            </h3>
            {/* data-nosnippet: 구글이 펼침 줄 문구를 검색 설명으로 발췌하지 않게(2026-08 스니펫 오염 대응) */}
            <div className="fold" id={`fold-${r.id}`} data-nosnippet="">
              <div>
                <div className="in">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="pic" src={r.image} alt={r.imageAlt} loading="lazy" decoding="async" />
                  <div className="min-w-0">
                    <p className="tag">{r.tagline}</p>
                    <p className="desc">{r.desc}</p>
                    <div className="links">
                      {r.tours.map((t) => (
                        <Link key={t.slug} href={`/tours/${t.slug}`}>
                          <span>{t.name}</span>
                          <Reading value={t.price} />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
