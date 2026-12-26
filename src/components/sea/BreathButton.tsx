'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

/** 켜고 끌 때 숨소리가 툭 끊기지 않게 크기를 천천히 바꾸는 시간 */
const FADE_MS = 700;

/**
 * 물속 숨소리 — 포뇨강사의 다이빙 영상에서 뽑은 실제 호흡기 소리.
 * 처음에는 꺼져 있고, 누르기 전에는 소리 파일을 내려받지도 않는다. 다른 탭으로 가면 쉰다.
 */
export default function BreathButton({ className = '' }: { className?: string }) {
  const t = useTranslations('nav');
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef(0);
  const [on, setOn] = useState(false);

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
      audio.current = new Audio('/sea/breath.m4a');
      audio.current.loop = true;
      audio.current.volume = 0;
    }
    try {
      await audio.current.play();
      setOn(true);
      fade(1);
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

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className={`inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] px-3 text-[15px] font-extrabold tracking-tight transition-colors ${
        on ? 'bg-fin text-rub' : 'bg-key text-white hover:bg-white hover:text-rub'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <circle cx="8" cy="15.5" r="4.5" />
        <circle cx="16.5" cy="9" r="3" />
        <circle cx="10.5" cy="4.5" r="1.7" />
      </svg>
      {t('breath')}
    </button>
  );
}
