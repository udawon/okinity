'use client';

import { useEffect, useRef, useState } from 'react';
import { SIZES, compose, paint, prepare, type Deck } from '@/lib/card-paint';
import type { Card } from '@/lib/cards';

/**
 * 카드 한 벌을 넘겨 보는 띠 — 손님이 넘길 때처럼 사진이 하나로 이어진다.
 * fresh: 아직 아무도 고치지 않은 초안이면 사진에 맞춰 차례와 글자리를 정해 onReady 로 돌려준다.
 */
export default function CardReel({
  card,
  fresh = false,
  onReady,
  selected = -1,
  onSelect,
  scale = 0.56,
  count
}: {
  card: Card;
  fresh?: boolean;
  onReady?: (card: Card) => void;
  selected?: number;
  onSelect?: (i: number) => void;
  scale?: number;
  /** 앞의 몇 장만 */
  count?: number;
}) {
  const [pages, setPages] = useState<HTMLCanvasElement[]>([]);
  const [error, setError] = useState('');
  const arranged = useRef(!fresh);

  useEffect(() => {
    let on = true;
    const timer = setTimeout(async () => {
      try {
        let deck: Deck = await prepare(card);
        if (!on) return;
        if (!arranged.current) {
          arranged.current = true;
          deck = compose(deck);
          onReady?.(deck.card);
        }
        setPages(paint(deck, SIZES.feed, scale).slice(0, count));
        setError('');
      } catch (e) {
        if (on) setError(e instanceof Error ? e.message : '그림을 만들지 못했어요.');
      }
    }, pages.length ? 160 : 0);
    return () => {
      on = false;
      clearTimeout(timer);
    };
    // 그려 둔 장이 바뀌었다고 다시 그리지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, scale, count]);

  if (error) return <p className="bad py-10 font-extrabold" role="alert">{error}</p>;
  const last = pages.length - 1;
  return (
    <ol className="reel" data-wait={pages.length ? undefined : ''} aria-label={`카드 ${pages.length}장`}>
      {pages.map((c, i) =>
        onSelect && i < (count ?? card.shots.length) ? (
          <li key={i}>
            <button type="button" aria-pressed={selected === i} aria-label={`${i + 1}번째 카드 고치기`} onClick={() => onSelect(selected === i ? -1 : i)}>
              <Sheet from={c} />
            </button>
          </li>
        ) : (
          <li key={i} aria-hidden={i === last || undefined}>
            <Sheet from={c} />
          </li>
        )
      )}
      {!pages.length && Array.from({ length: Math.min(count ?? 4, 4) }, (_, i) => <li key={i}><span className="blank" /></li>)}
    </ol>
  );
}

function Sheet({ from }: { from: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = from.width;
    c.height = from.height;
    c.getContext('2d')!.drawImage(from, 0, 0);
  }, [from]);
  return <canvas ref={ref} />;
}
