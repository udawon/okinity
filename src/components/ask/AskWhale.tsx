'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from '@/i18n/routing';
import Whale from './Whale';
import { ASK_EVENT } from './open-ask';

const loadPanel = () => import('./AskPanel');
const AskPanel = dynamic(loadPanel, { ssr: false });

/**
 * 고래상어에게 물어보기 — 오른쪽 아래에 떠 있다가 누르면 창이 열린다. 한국어 화면에만 둔다(답이 한국어뿐).
 * 비켜 있는 곳: 홈 첫 화면(거북이가 먼저), 예약 화면(적는 칸을 가린다), 투어 예약 카드의 질문 칸이 보일 때(그 안에 따로 있다),
 * 어드민이 고치려고 띄운 화면. 창과 답은 처음 부를 때 내려받는다.
 */
export default function AskWhale({ kakaoUrl }: { kakaoUrl: string }) {
  const pathname = usePathname();
  const tour = pathname.match(/^\/tours\/([\w-]+)$/)?.[1];
  const [ready, setReady] = useState(false);
  /** 첫 화면이나 예약 카드의 질문 칸이 보이는 중 */
  const [covered, setCovered] = useState(true);
  const [called, setCalled] = useState(false);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => setReady(window.top === window.self), []);

  useEffect(() => {
    const spots = document.querySelectorAll('.hero, #asked');
    if (!spots.length) return setCovered(false);
    const seen = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
        setCovered(seen.size > 0);
      },
      { rootMargin: '-25% 0px 0px 0px' }
    );
    spots.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  const show = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setCalled(true);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    window.addEventListener(ASK_EVENT, show);
    return () => window.removeEventListener(ASK_EVENT, show);
  }, [show]);

  if (!ready) return null;
  const away = open || covered || pathname === '/reserve';
  return (
    <>
      <button
        type="button"
        className="ask-fab"
        data-away={away || undefined}
        aria-hidden={away || undefined}
        tabIndex={away ? -1 : undefined}
        onClick={show}
        onPointerEnter={() => void loadPanel()}
      >
        <Whale />
        <span>물어보기</span>
      </button>
      {called && <AskPanel open={open} onClose={close} tour={tour} kakaoUrl={kakaoUrl} />}
    </>
  );
}
