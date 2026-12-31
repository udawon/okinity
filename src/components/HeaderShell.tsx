'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { barHidden } from '@/lib/sea-depth';

/** 지금 화면 가운데가 바다만 보이는 구간([data-open-sea])인지 */
function isOverSea(): boolean {
  const vh = window.innerHeight;
  return [...document.querySelectorAll<HTMLElement>('[data-open-sea]')].some((el) => {
    const r = el.getBoundingClientRect();
    return r.top < vh * 0.55 && r.bottom > vh * 0.4;
  });
}

/**
 * 위쪽 띠 껍데기.
 * - 맨 위: 띠 없이 바다 위에 메뉴 글씨만.
 * - 내려가면: 검은 띠.
 * - 바다만 보이는 구간을 내려가는 동안: 숨는다. 조금이라도 위로 올리면 다시 나온다(lib/sea-depth barHidden).
 * 바다 구간인지는 <html data-over-sea> 로 물고기에게도 알려 준다(components/sea).
 */
export default function HeaderShell({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let raf = 0;
    let last = window.scrollY;
    let up = false;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      if (Math.abs(y - last) > 5) {
        up = y < last;
        last = y;
      }
      const overSea = isOverSea();
      const mark = overSea ? '1' : '0';
      if (document.documentElement.dataset.overSea !== mark) document.documentElement.dataset.overSea = mark;
      setSolid(y > 24);
      setHidden(
        barHidden({
          overSea,
          scrollingUp: up,
          y,
          menuOpen: !!ref.current?.querySelector('[aria-expanded="true"]'),
          focusInside: !!ref.current?.querySelector(':focus-visible')
        })
      );
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // 화면을 옮기면 구간이 바뀐다 — 내용이 그려진 뒤 다시 본다
    const seen = new MutationObserver(schedule);
    seen.observe(document.querySelector('main') ?? document.body, { childList: true });
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <header
      ref={ref}
      className="site-bar"
      data-solid={solid ? '1' : '0'}
      data-hidden={hidden ? '1' : '0'}
      onFocusCapture={() => setHidden(false)}
    >
      {children}
    </header>
  );
}
