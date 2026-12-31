'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/routing';
import { bakedStop, floorHorizon, seaPose, waterZone } from '@/lib/sea-depth';
import { createFish } from './fish';
import { createLightSea } from './light-renderer';
import { loadPicture } from './load-picture';
import { createSeaRenderer, type SeaRenderer } from './renderer';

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

function makeVideo(): HTMLVideoElement {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto' });
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  const av1 = video.canPlayType('video/mp4; codecs="av01.0.05M.08"') === 'probably';
  video.src = av1 ? '/sea/surface-av1.mp4' : '/sea/surface.mp4';
  video.currentTime = 4; // 먼저 보이는 사진(surface.webp)과 같은 순간
  return video;
}

/**
 * 손님 화면 전체가 함께 쓰는 바다 하나. 레이아웃에 한 번만 놓여 화면을 옮겨도 이어진다.
 * 스크롤하면 카메라가 가라앉을 뿐, 영상이 바뀌지 않는다(lib/sea-depth).
 * 휴대폰은 같은 바다를 깊이마다 미리 그려 둔 그림으로 가볍게 그린다(light-renderer) — 스크롤이 밀리지 않는 것이 먼저다.
 * 자바스크립트나 WebGL 이 없으면 뒤에 깔린 사진·색(CSS)이 그대로 보인다.
 */
export default function Sea() {
  const pathname = usePathname();
  const path = useRef(pathname);
  const jump = useRef(false);
  const waterRef = useRef<HTMLCanvasElement>(null);
  const fishRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (path.current !== pathname) jump.current = true;
    path.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const water = waterRef.current;
    const fishCanvas = fishRef.current;
    if (!water || !fishCanvas) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phone = window.matchMedia('(max-width: 860px)').matches;
    const touch = window.matchMedia('(pointer: coarse)').matches; // 태블릿: 같은 바다를 덜 촘촘히, 영상 없이
    let stop = false;
    let raf = 0;
    let sea: SeaRenderer | null = null;
    let poster: HTMLImageElement | null = null;
    let video: HTMLVideoElement | null = null;
    const fish = calm ? null : createFish(fishCanvas);

    let y = window.scrollY;
    let lastY = y;
    let last = 0;
    let idle = 1; // 마지막으로 그린 뒤 지난 시간(초)
    let base = { depth: 0, height: 0, pitch: 0, floor: 0, stop: 0 };
    let slide = { depth: 0, height: 0, pitch: 0, floor: 0, stop: 0 }; // 화면을 옮길 때 이전 자리에서 부드럽게 이어 주는 차이

    // 바닥 구역과 화면 끝의 자리 — 매 장면마다 재지 않고 가끔만 다시 잰다(사진이 늦게 떠서 밀릴 수 있다)
    let floorAt: number | null = null;
    let end = 0;
    let measured = -1e4;
    const measure = () => {
      const floorEl = document.querySelector<HTMLElement>('[data-sea-floor]');
      floorAt = floorEl ? floorEl.getBoundingClientRect().top + window.scrollY : null;
      end = document.documentElement.scrollHeight;
    };

    const pose = () => {
      const vh = window.innerHeight;
      const top = floorAt === null ? null : floorAt - y; // y 는 스크롤을 조금 늦게 따라온다(물속의 카메라)
      const max = end - vh;
      const home = path.current === '/';
      const p = seaPose({ y, vh, floorTop: floorAt === null ? max : Math.min(max, floorAt), home, calm });
      return { ...p, floor: floorHorizon(top, vh), stop: bakedStop({ depth: p.depth, screens: y / vh, home }) };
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
      if (jump.current || ms - measured > 500) {
        measured = ms;
        measure();
      }
      if (jump.current) {
        jump.current = false;
        y = window.scrollY;
        lastY = y;
        const now = pose();
        slide = { depth: base.depth - now.depth, height: base.height - now.height, pitch: base.pitch - now.pitch, floor: 0, stop: base.stop - now.stop };
      }
      const target = pose();
      const ease = Math.exp(-dt * 3);
      slide.depth *= ease;
      slide.height *= ease;
      slide.pitch *= ease;
      slide.stop *= ease;
      base = {
        depth: target.depth + slide.depth,
        height: target.height + slide.height,
        pitch: target.pitch + slide.pitch,
        floor: target.floor,
        stop: Math.max(0, target.stop + slide.stop)
      };
      const dy = y - lastY;
      lastY = y;

      // 휴대폰의 첫 화면은 거북이 영상이 바다를 다 덮는다 — 안 보이는 바다를 그리느라 영상이 밀리지 않게 쉰다
      if (phone && path.current === '/' && window.scrollY < 2 && water.dataset.ready && Math.abs(dy) < 0.2) return;

      // 가만히 볼 때는 1초에 30번이면 충분하다(휴대폰 배터리)
      const moving = Math.abs(dy) > 0.2;
      idle += dt;
      if (!moving && idle < 0.03) return;
      if (sea) {
        if (video && video.readyState > 1 && !video.paused) sea.setSurface?.(video);
        const ok = sea.draw({ time: ms / 1000, ...base, sway: calm ? 0 : 1 });
        if (ok && !water.dataset.ready) water.dataset.ready = '1';
      }
      if (fish) {
        const open = document.documentElement.dataset.overSea === '1';
        fish.draw(ms / 1000, Math.min(0.05, idle), { zone: waterZone(base.depth), depth: base.depth, overSea: open, scrollBy: dy, textBands });
      }
      idle = 0;
    };

    // 수면은 사진 한 장(물결은 셰이더가 흔든다)으로 시작하고, 홈에서 내려가기 시작하면 같은 순간의 실제 영상으로
    // 이어진다. 첫 화면은 거북이 영상(home/HeroFilm)이 덮고 있어 그전에는 받을 필요가 없다.
    const wake = () => {
      if (video || !sea?.setSurface || path.current !== '/' || touch || lightLoad() || calm) return;
      if (document.readyState !== 'complete' || window.scrollY < window.innerHeight * 0.12) return;
      video = makeVideo();
      video.play().catch(() => {});
    };
    window.addEventListener('scroll', wake, { passive: true });

    // 휴대폰이 그림 기억 공간을 거둬 가면 뒤에 깔린 CSS 바다로 돌아간다
    const onLost = () => {
      sea = null;
      delete water.dataset.ready;
    };

    const start = async () => {
      measure();
      if (phone) {
        sea = createLightSea(water, loadPicture); // 첫 그림이 오면 그때부터 그린다(tick)
      } else {
        poster = await loadImage('/sea/surface.webp').catch(() => null);
        if (stop || !poster) return;
        sea = createSeaRenderer(water, poster, touch ? 0.5e6 : undefined);
      }
      if (!sea) return;
      base = pose();
      if (sea.draw({ time: 0, ...base, sway: 0 })) water.dataset.ready = '1';
      water.addEventListener('webglcontextlost', onLost, { once: true });
      (phone ? loadPicture : loadImage)('/sea/floor.webp')
        .then((f) => !stop && sea?.setFloor(f))
        .catch(() => {});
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
    window.addEventListener('touchstart', nudge, { passive: true });
    document.addEventListener('pointerleave', away);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('resize', onResize);
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      water.removeEventListener('webglcontextlost', onLost);
      video?.pause();
      window.removeEventListener('scroll', wake);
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
