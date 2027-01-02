'use client';

import { useEffect, useRef, useState } from 'react';
import type { Card } from '@/lib/cards';
import CardReel from './CardReel';

/** 카드 표지 한 장 — 눈에 들어올 때 그린다 */
export default function CardCover({ card, fresh }: { card: Card; fresh: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: '300px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  // 표지에 쓰는 사진만 읽는다
  const [one] = useState<Card>(() => ({ ...card, shots: card.shots.slice(0, 1) }));
  return (
    <div ref={ref} className="cover" aria-label={`${card.title} ${card.sub}`}>
      {near ? <CardReel card={one} fresh={fresh} scale={0.36} count={1} /> : <span className="blank" />}
    </div>
  );
}
