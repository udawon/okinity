'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/routing';
import { floorHorizon, seaPose, waterZone } from '@/lib/sea-depth';
import { createFish } from './fish';
import { createSeaRenderer, type SeaRenderer } from './renderer';
import { onSurfaceMedia, type SurfaceMedia } from './surface-store';

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

/** 데이터 절약을 켰거나 느린 연결이면 영상 대신 사진 한 장으로 */
function lightLoad(): boolean {
  const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c?.saveData || /(^|-)2g$/.test(c?.effectiveType ?? '');
}

/** 기본 수면 영상이 시작하는 자리(초). 영상은 끝과 처음이 이어져 있어 어디서 시작해도 된다. */
const START = 4;

function makeVideo(sources: string[]): HTMLVideoElement {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  const av1 = video.canPlayType('video/mp4; codecs="av01.0.05M.08"') === 'probably';
  video.src = sources.length > 1 && !av1 ? sources[1] : sources[0];
  // 기본 영상은 수영하는 사람이 제목 옆에 있는 장면부터 — 먼저 보이는 사진(surface.webp)도 같은 순간이다
  if (sources.length > 1) video.currentTime = START;
  return video;
}

/**
 * 손님 화면 전체가 함께 쓰는 바다 하나. 레이아웃에 한 번만 놓여 화면을 옮겨도 이어진다.
 * 스크롤하면 카메라가 가라앉을 뿐, 영상이 바뀌지 않는다(lib/sea-depth).
 * 자바스크립트나 WebGL 이 없으면 뒤에 깔린 사진·색(CSS)이 그대로 보인다.
 */
export default function Sea() {
  const pathname = usePathname();
  const path = useRef(pathname);
  const jump = useRef(false);
  const surface = useRef(() => {});
  const waterRef = useRef<HTMLCanvasElement>(null);
  const fishRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (path.current !== pathname) jump.current = true;
    path.current = pathname;
    surface.current(); // 다른 화면에서 홈으로 오면 그때 영상을 받는다
  }, [pathname]);

  useEffect(() => {
    const water = waterRef.current;
    const fishCanvas = fishRef.current;
    if (!water || !fishCanvas) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stop = false;
    let raf = 0;
    let sea: SeaRenderer | null = null;
    let poster: HTMLImageElement | null = null;
    let video: HTMLVideoElement | null = null;
    let videoOwn = false;
    let offMedia = () => {};
    let sink = () => {};
    const fish = calm ? null : createFish(fishCanvas);

    let y = window.scrollY;
    let lastY = y;
    let last = 0;
    let drawn = 0;
    let base = { depth: 0, height: 0, pitch: 0, floor: 0 };
    let slide = { depth: 0, height: 0, pitch: 0, floor: 0 }; // 화면을 옮길 때 이전 자리에서 부드럽게 이어 주는 차이

    const pose = () => {
      const vh = window.innerHeight;
      const floorEl = document.querySelector<HTMLElement>('[data-sea-floor]');
      const lag = window.scrollY - y; // 물속이라 카메라가 조금 늦게 따라온다
      const top = floorEl ? floorEl.getBoundingClientRect().top + lag : null;
      const max = document.documentElement.scrollHeight - vh;
      const p = seaPose({ y, vh, floorTop: top === null ? max : Math.min(max, top + y), home: path.current === '/', calm });
      return { ...p, floor: floorHorizon(top, vh) };
    };

    // 바다 위에 바로 놓인 제목 자리 — 물고기가 그 뒤로 지나가지 않게
    const textBands = () =>
      Array.from(document.querySelectorAll('main .on-water'), (el) => el.getBoundingClientRect())
        .filter((r) => r.bottom > 0 && r.top < window.innerHeight)
        .map((r): [number, number] => [r.top, r.bottom]);

    const tick = (ms: number) => {
      if (stop) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
      last = ms;
      y += (window.scrollY - y) * (calm ? 1 : 1 - Math.exp(-dt * 11));
      if (Math.abs(window.scrollY - y) < 0.3) y = window.scrollY;
      const target = pose();
      if (jump.current) {
        jump.current = false;
        y = window.scrollY;
        lastY = y;
        const now = pose();
        slide = { depth: base.depth - now.depth, height: base.height - now.height, pitch: base.pitch - now.pitch, floor: 0 };
        Object.assign(target, now);
      }
      const ease = Math.exp(-dt * 3);
      slide.depth *= ease;
      slide.height *= ease;
      slide.pitch *= ease;
      base = { depth: target.depth + slide.depth, height: target.height + slide.height, pitch: target.pitch + slide.pitch, floor: target.floor };
      const dy = y - lastY;
      lastY = y;

      // 가만히 볼 때는 1초에 30번이면 충분하다(휴대폰 배터리)
      if (sea && (Math.abs(dy) > 0.2 || ms - drawn > 30)) {
        drawn = ms;
        if (video && video.readyState > 1 && !video.paused) sea.setSurface(video, videoOwn);
        sea.draw({ time: ms / 1000, depth: base.depth, height: base.height, pitch: base.pitch, floor: base.floor, sway: calm ? 0 : 1 });
      }
      if (fish) {
        const open = document.documentElement.dataset.overSea === '1';
        fish.draw(ms / 1000, dt, { zone: waterZone(base.depth), depth: base.depth, overSea: open, scrollBy: dy, textBands });
      }
    };

    // 수면 그림 고르기 — 홈은 실제 영상, 글이 먼저인 나머지 화면은 같은 바다의 사진 한 장(물결은 셰이더가 흔든다).
    // 홈에서 이미 받은 영상은 다른 화면에서도 그대로 이어 쓴다.
    let own: SurfaceMedia = null;
    let shown = 'still';
    const pickSurface = async () => {
      if (!sea || !poster) return;
      const film = shown === 'film' || (path.current === '/' && !lightLoad());
      const next = own?.url ?? (film ? 'film' : 'still');
      if (next === shown) return;
      shown = next;
      video?.pause();
      video = null;
      if (own?.type === 'image') {
        const image = await loadImage(own.url).catch(() => null);
        if (image && !stop && shown === next) sea?.setSurface(image, true);
        return;
      }
      if (next === 'still') {
        sea.setSurface(poster, false);
        return;
      }
      videoOwn = !!own;
      video = makeVideo(own ? [own.url] : ['/sea/surface-av1.mp4', '/sea/surface.mp4']);
      video.play().catch(() => {});
    };
    surface.current = () => void pickSurface();

    // 휴대폰이 그림 기억 공간을 거둬 가면 뒤에 깔린 CSS 바다로 돌아간다
    const onLost = () => {
      sea = null;
      delete water.dataset.ready;
    };

    const start = async () => {
      poster = await loadImage('/sea/surface.webp').catch(() => null);
      if (stop || !poster) return;
      sea = createSeaRenderer(water, poster);
      if (!sea) {
        const root = water.parentElement!;
        sink = () => root.style.setProperty('--sink', String(Math.min(1, window.scrollY / window.innerHeight)));
        sink();
        window.addEventListener('scroll', sink, { passive: true });
        return;
      }
      base = pose();
      sea.draw({ time: 0, ...base, sway: 0 });
      water.dataset.ready = '1';
      water.addEventListener('webglcontextlost', onLost, { once: true });
      loadImage('/sea/floor.webp').then((f) => !stop && sea?.setFloor(f)).catch(() => {});
      // 글과 사진이 먼저 뜬 다음 영상을 받는다
      const begin = () => !stop && 
        (offMedia = onSurfaceMedia((m) => {
          own = m;
          void pickSurface();
        }));
      if (document.readyState === 'complete') begin();
      else window.addEventListener('load', begin, { once: true });
    };
    void start();
    raf = requestAnimationFrame(tick);

    const onMove = (e: PointerEvent) => fish?.pointer(e.clientX, e.clientY);
    const onDown = (e: PointerEvent) => {
      fish?.pointer(e.clientX, e.clientY);
      const target = e.target as HTMLElement | null;
      if (!target?.closest('a,button,input,select,textarea,header,footer,[data-panel],[role=dialog]')) fish?.bubble(e.clientX, e.clientY, 9);
    };
    const away = () => fish?.pointer(-1e4, -1e4);
    const onTouchEnd = () => window.setTimeout(away, 500);
    const onResize = () => fish?.resize();
    // 다른 탭을 보는 동안에는 영상도 쉰다
    const onVisible = () => {
      if (!video) return;
      if (document.hidden) video.pause();
      else video.play().catch(() => {});
    };
    // 저전력 모드처럼 자동 재생이 막힌 휴대폰은 첫 손길에 다시 시도한다
    const nudge = () => video?.paused && video.play().catch(() => {});
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchstart', nudge, { passive: true, once: true });
    document.addEventListener('pointerleave', away);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('resize', onResize);
    return () => {
      stop = true;
      surface.current = () => {};
      cancelAnimationFrame(raf);
      offMedia();
      water.removeEventListener('webglcontextlost', onLost);
      video?.pause();
      window.removeEventListener('scroll', sink);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchstart', nudge);
      document.removeEventListener('pointerleave', away);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('resize', onResize);
      delete water.dataset.ready;
    };
  }, []);

  return (
    <div className={`sea-bg${pathname === '/' ? ' sea-top' : ''}`} aria-hidden>
      <canvas ref={waterRef} className="sea-water" />
      <canvas ref={fishRef} />
    </div>
  );
}
