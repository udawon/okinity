'use client';

import { useEffect, useRef, useState } from 'react';
import type { SeaEvent } from '@/lib/events';
import { cdnMedia, photoAt } from '@/lib/media';
import { okinawaTodayKey } from '@/lib/okinawa-date';
import { Link } from '@/i18n/routing';
import InviteCard from './InviteCard';

/** 거북이 바다를 먼저 보고 나서 떠오르게 */
const WAIT_MS = 2800;
const SEEN = 'okinity-invite';
const mark = (id: string) => `${id}:${okinawaTodayKey()}`;

function seenToday(id: string): boolean {
  try {
    return localStorage.getItem(SEEN) === mark(id);
  } catch {
    return false;
  }
}

/**
 * 첫 화면의 초대장 — 행사 기간에만, 하루에 한 번 아래에서 떠오른다.
 * 화면을 덮지 않고 아래로 내려가면 바다와 함께 지나간다. 접으면 작은 조각으로 남아 다시 펼 수 있다.
 */
export default function HomeInvite({ event }: { event: SeaEvent }) {
  const [at, setAt] = useState<'' | 'up' | 'away' | 'tab'>('');
  const box = useRef<HTMLElement>(null);
  // 폰에서는 바닷소리 단추가 초대장 높이만큼 비켜 올라간다
  useEffect(() => {
    if (at === 'up') document.body.style.setProperty('--invite', `${box.current?.offsetHeight ?? 108}px`);
  }, [at]);

  useEffect(() => {
    if (seenToday(event.id)) return setAt('tab');
    const timer = window.setTimeout(() => {
      // 벌써 아래를 보고 있으면 따라가지 않는다
      if (window.scrollY > window.innerHeight * 0.4) return setAt('tab');
      setAt('up');
      try {
        localStorage.setItem(SEEN, mark(event.id));
      } catch {
        // 저장이 막힌 브라우저 — 다음에 또 떠오를 뿐이다
      }
    }, WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [event.id]);

  if (!at) return null;
  if (at === 'tab')
    return (
      <button type="button" className="invite-tab" onClick={() => setAt('up')} aria-label={`${event.title} 초대장 펼치기`}>
        {event.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoAt(cdnMedia(event.photo), 384) ?? cdnMedia(event.photo)} alt="" />
        )}
        <span>{event.title}</span>
      </button>
    );
  return (
    <aside
      ref={box}
      className="invite-at"
      aria-label="행사 초대장"
      data-up={at === 'up' ? '' : undefined}
      data-away={at === 'away' ? '' : undefined}
      onAnimationEnd={(e) => e.animationName === 'invite-sink' && setAt('tab')}
    >
      <div className="afloat">
        <Link href={`/events/${event.id}`} className="invite" data-plain={event.photo ? undefined : ''}>
          <InviteCard event={event} />
        </Link>
        <button
          type="button"
          className="invite-shut"
          aria-label="초대장 접어 두기"
          onClick={() => setAt(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'tab' : 'away')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
            <path d="M4 4l16 16M20 4 4 20" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
