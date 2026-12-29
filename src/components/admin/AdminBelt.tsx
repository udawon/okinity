'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '@/app/admin/actions';
import { ADMIN_MENU, menuAt } from '@/lib/admin-menu';

/** 떠 있는 메뉴 띠 — 새 사이트의 띠와 같은 모양, 다섯 칸. 내려가면 바탕이 진해져 흰 갑판 위에서도 읽힌다. */
export default function AdminBelt() {
  const { group } = menuAt(usePathname());
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const update = () => setSolid(window.scrollY > 70);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <div className="belt" data-solid={solid ? '1' : '0'}>
      <Link href="/admin" className="home" aria-label="OKINITY 어드민 첫 화면">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-white.png" alt="OKINITY" width={819} height={235} />
      </Link>
      <nav className="pill" aria-label="어드민 메뉴">
        {ADMIN_MENU.map((g) => (
          <Link key={g.label} href={g.pages[0].href} aria-current={g === group ? 'page' : undefined} aria-label={g.label}>
            {g.short ? (
              <>
                <span className="full">{g.label}</span>
                <span className="short">{g.short}</span>
              </>
            ) : (
              g.label
            )}
          </Link>
        ))}
      </nav>
      <div className="side">
        <a href="/ko" target="_blank" rel="noreferrer">
          손님 화면 보기
        </a>
        <form action={logout}>
          <button type="submit">나가기</button>
        </form>
      </div>
    </div>
  );
}

/** 바다 위 제목 옆 — 지금 칸에 있는 화면들 */
export function AdminTabs() {
  const { group, page } = menuAt(usePathname());
  if (group.pages.length < 2) return null;
  return (
    <nav className="tabs" aria-label={`${group.label} 화면`}>
      {group.pages.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          aria-current={p === page ? 'page' : undefined}
          ref={p === page ? (el) => el?.parentElement?.scrollTo({ left: el.offsetLeft - 60 }) : undefined}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
