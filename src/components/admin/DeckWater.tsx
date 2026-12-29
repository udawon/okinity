'use client';

import { useEffect, useRef } from 'react';
import { createDeckSea, type DeckSea } from './deck-sea';

/** 난간 아래 갑판에 햇빛이 어른거리는 높이(점) */
const SPILL = 190;

/**
 * 위쪽 바다. 사진이 먼저 보이고, 준비되면 같은 자리에서 물결이 살아난다.
 * 화면 밖으로 나가거나 창을 가리면 멈추고, 움직임을 줄인 사람에게는 사진 그대로 둔다.
 */
export default function DeckWater() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const img = image.current;
    if (!el || !img || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let sea: DeckSea | null = null;
    let raf = 0;
    let last = 0;
    let gone = false;
    let seen = true;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 30) return; // 1초에 30장이면 물결에는 충분하다
      last = now;
      sea!.draw(now / 1000);
    };
    const play = () => {
      cancelAnimationFrame(raf);
      if (sea && seen && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const fit = () => {
      if (!sea) return;
      const r = img.getBoundingClientRect();
      if (!r.width || !r.height) return;
      sea.size(r.width, r.height + SPILL, r.height, img);
      sea.draw(performance.now() / 1000);
    };

    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      play();
    });
    const resize = new ResizeObserver(fit);
    img
      .decode()
      .then(() => createImageBitmap(img))
      .then((picture) => {
        if (gone) return;
        sea = createDeckSea(el, picture);
        if (!sea) return;
        fit();
        el.dataset.ready = '';
        view.observe(el);
        resize.observe(img);
        document.addEventListener('visibilitychange', play);
        play();
      })
      .catch(() => {}); // 못 그리면 사진 그대로
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      view.disconnect();
      resize.disconnect();
      document.removeEventListener('visibilitychange', play);
      sea?.end();
    };
  }, []);

  return (
    <div className="water" aria-hidden>
      <picture>
        <source media="(max-width: 860px)" srcSet="/admin/sea-phone.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={image} src="/admin/sea.webp" alt="" fetchPriority="high" />
      </picture>
      <canvas ref={canvas} style={{ height: `calc(100% + ${SPILL}px)` }} />
    </div>
  );
}
