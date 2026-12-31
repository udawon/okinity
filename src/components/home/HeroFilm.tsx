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

const PHONE = '(max-width: 860px)';

/**
 * 휴대폰은 어느 기기나 전용 칩으로 푸는 H.264 를 쓴다. 더 작은 AV1 은 칩이 없으면 장면이 빠져 뚝뚝 끊기므로,
 * PC 라도 "전력을 덜 쓰며 부드럽게" 풀 수 있다고 답할 때만 고른다.
 */
async function pickFilm(): Promise<string> {
  if (window.matchMedia(PHONE).matches) return '/sea/film-phone.mp4';
  const info = await navigator.mediaCapabilities
    ?.decodingInfo({
      type: 'file',
      video: { contentType: 'video/mp4; codecs="av01.0.09M.08"', width: 1600, height: 900, bitrate: 1_600_000, framerate: 60 }
    })
    .catch(() => null);
  return info?.supported && info.smooth && info.powerEfficient ? '/sea/film-60-av1.mp4' : '/sea/film-60.mp4';
}

/**
 * 첫 화면의 바다 — 손님을 맞이하는 거북이(포뇨강사가 찍은 영상을 절반 속도로).
 * 휴대폰 영상은 물색·좌우 뒤집기·가장자리 녹이기까지 미리 구워 두었다 — 화면에서는 영상만 튼다.
 * 가장자리를 물에 녹여, 내려가면 거북이가 위로 멀어지며 아래의 바다(components/sea)로 그대로 이어진다.
 * 사진이 먼저 보이고, 글과 사진이 다 뜬 뒤 영상을 받는다. 어드민이 올린 첫 화면 사진·영상이 있으면 그것을 쓴다.
 */
export default function HeroFilm({ media }: { media: HeroMedia }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState('');
  const [on, setOn] = useState(false);
  const [still, setStill] = useState(false);
  const own = media?.url;
  const film = !own || media?.type === 'video';

  useEffect(() => {
    if (!film) return;
    if (stillOnly()) {
      // 기본 거북이는 사진이 깔려 있다. 어드민이 올린 영상에는 사진이 없으니 첫 장면만 받아 멈춰 둔다
      if (own) {
        setStill(true);
        setSrc(`${own}#t=0.1`);
      }
      return;
    }
    let gone = false;
    const pick = async () => {
      const film = own ?? (await pickFilm());
      if (!gone) setSrc(film);
    };
    if (document.readyState === 'complete') void pick();
    else window.addEventListener('load', pick, { once: true });
    return () => {
      gone = true;
      window.removeEventListener('load', pick);
    };
  }, [film, own]);

  // 화면 밖이거나 다른 탭을 보는 동안에는 쉰다. 자동 재생이 막힌 휴대폰은 첫 손길에 다시 시도한다.
  useEffect(() => {
    const video = ref.current;
    if (!video || !src || still) return;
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
  }, [src, still]);

  return (
    <div className={own ? 'film own' : 'film'} aria-hidden>
      <div className="shot">
        {!own && (
          <picture>
            <source media={PHONE} srcSet="/sea/film-phone.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sea/film-60.webp" alt="" fetchPriority="high" />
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
            autoPlay={!still}
            preload={still ? 'metadata' : 'auto'}
            data-on={on || undefined}
            onLoadedData={() => still && setOn(true)}
            onPlaying={() => setOn(true)}
          />
        )}
      </div>
    </div>
  );
}
