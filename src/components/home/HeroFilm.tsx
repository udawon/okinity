'use client';

import { useEffect, useRef, useState } from 'react';

export type HeroMedia = { url: string; type: 'image' | 'video' } | null;

/** 데이터 절약을 켰거나 느린 연결, 움직임 줄이기 설정이면 사진 한 장으로 둔다 */
function stillOnly(): boolean {
  const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return (
    !!c?.saveData || /(^|-)2g$/.test(c?.effectiveType ?? '') || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * 첫 화면의 바다 — 손님을 맞이하는 거북이(포뇨강사가 찍은 영상을 절반 속도로).
 * 가장자리를 물에 녹여, 내려가면 거북이가 위로 멀어지며 아래의 바다(components/sea)로 그대로 이어진다.
 * 사진이 먼저 보이고, 글과 사진이 다 뜬 뒤 영상을 받는다. 어드민이 올린 첫 화면 사진·영상이 있으면 그것을 쓴다.
 */
export default function HeroFilm({ media }: { media: HeroMedia }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState('');
  const [on, setOn] = useState(false);
  const own = media?.url;
  const film = !own || media?.type === 'video';

  useEffect(() => {
    if (!film || stillOnly()) return;
    const pick = () => {
      if (own) return setSrc(own);
      const size = window.matchMedia('(max-width: 860px)').matches ? '-s' : '';
      const av1 = document.createElement('video').canPlayType('video/mp4; codecs="av01.0.05M.08"') === 'probably';
      setSrc(`/sea/film${size}${av1 ? '-av1' : ''}.mp4`);
    };
    if (document.readyState === 'complete') pick();
    else window.addEventListener('load', pick, { once: true });
    return () => window.removeEventListener('load', pick);
  }, [film, own]);

  // 화면 밖이거나 다른 탭을 보는 동안에는 쉰다. 자동 재생이 막힌 휴대폰은 첫 손길에 다시 시도한다.
  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;
    let seen = true;
    const sync = () => {
      if (seen && !document.hidden) video.play().catch(() => {});
      else video.pause();
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    io.observe(video);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('touchstart', sync, { passive: true, once: true });
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('touchstart', sync);
    };
  }, [src]);

  return (
    <div className={own ? 'film own' : 'film'} aria-hidden>
      <div className="shot">
        {!own && (
          <picture>
            <source media="(max-width: 860px)" srcSet="/sea/film-s.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sea/film.webp" alt="" fetchPriority="high" />
          </picture>
        )}
        {own && media?.type === 'image' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={own} alt="" fetchPriority="high" />
        )}
        {src && (
          <video
            ref={ref}
            src={src}
            muted
            loop
            playsInline
            autoPlay
            preload="auto"
            data-on={on || undefined}
            onPlaying={() => setOn(true)}
          />
        )}
      </div>
    </div>
  );
}
