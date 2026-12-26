'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/routing';

/** 켜고 끌 때 소리가 툭 끊기지 않게 크기를 천천히 바꾸는 시간 */
const FADE_MS = 900;

/**
 * 바다소리 — 잔잔한 파도 소리. 메뉴 자리를 차지하지 않게 화면 왼쪽 아래에 따로 둔다.
 * 꺼져 있을 때는 홈 첫 화면에서만 보이고, 켜면 어디서든 끌 수 있게 작은 동그라미로 따라다닌다.
 * 처음에는 꺼져 있고, 누르기 전에는 소리 파일을 내려받지도 않는다. 다른 탭으로 가면 쉰다.
 */
export default function SeaSoundButton() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef(0);
  const [on, setOn] = useState(false);
  const [atTop, setAtTop] = useState(pathname === '/');

  useEffect(() => {
    const hero = document.querySelector('.hero');
    if (!hero) return setAtTop(false);
    const io = new IntersectionObserver(([e]) => setAtTop(e.intersectionRatio > 0.7), { threshold: [0.7] });
    io.observe(hero);
    return () => io.disconnect();
  }, [pathname]);

  const fade = (to: number, done?: () => void) => {
    const el = audio.current;
    if (!el) return;
    window.clearInterval(timer.current);
    const from = el.volume;
    const start = performance.now();
    timer.current = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - start) / FADE_MS);
      el.volume = from + (to - from) * k;
      if (k === 1) {
        window.clearInterval(timer.current);
        done?.();
      }
    }, 30);
  };

  const toggle = async () => {
    if (on) {
      setOn(false);
      fade(0, () => audio.current?.pause());
      return;
    }
    if (!audio.current) {
      audio.current = new Audio('/sea/waves.m4a');
      audio.current.loop = true;
      audio.current.volume = 0;
    }
    try {
      await audio.current.play();
      setOn(true);
      fade(0.7); // 은은하게
    } catch {
      setOn(false); // 소리 재생이 막힌 기기 — 켜진 것처럼 보이지 않게
    }
  };

  useEffect(() => {
    const onVisible = () => {
      if (!audio.current || !on) return;
      if (document.hidden) audio.current.pause();
      else audio.current.play().catch(() => setOn(false));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [on]);

  useEffect(
    () => () => {
      window.clearInterval(timer.current);
      audio.current?.pause();
    },
    []
  );

  const hidden = !atTop && !on;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={t('seaSound')}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className="sea-sound"
      data-small={!atTop || undefined}
      data-hidden={hidden || undefined}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <path d="M2 8.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
        <path d="M2 13c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
        <path d="M2 17.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" />
      </svg>
      <span>{t('seaSound')}</span>
    </button>
  );
}
