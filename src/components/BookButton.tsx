'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';

/**
 * 상시 노출 예약 버튼 — 휴대폰·태블릿 전용 오른쪽 아래 고정.
 * 데스크탑은 위쪽 띠에 예약 버튼이 있으므로 두지 않는다.
 * 이미 예약 버튼이 보이는 곳([data-hide-book]: 홈 첫 화면·홈 예약 구역)에서는 겹치지 않게 비킨다.
 * 예약 화면과 투어 상세(자체 하단 예약 바가 있음)에서도 숨긴다.
 */
export default function BookButton() {
  const t = useTranslations('nav');
  const pathname = usePathname(); // 로케일 프리픽스 제외 경로
  const off = pathname === '/reserve' || pathname.startsWith('/tours/');
  const [covered, setCovered] = useState(pathname === '/');

  useEffect(() => {
    if (off) return;
    const visible = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
        setCovered(visible.size > 0);
      },
      { rootMargin: '-15% 0px -15% 0px' }
    );
    const targets = document.querySelectorAll('[data-hide-book]');
    if (!targets.length) setCovered(false);
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname, off]);

  if (off) return null;

  return (
    <Link
      href="/reserve"
      aria-hidden={covered || undefined}
      tabIndex={covered ? -1 : undefined}
      className={`go fixed bottom-[calc(18px+env(safe-area-inset-bottom))] right-4 z-30 !min-h-[54px] !px-5 !text-[17px] transition-[transform,opacity] duration-200 lg:!hidden ${
        covered ? 'pointer-events-none translate-y-6 opacity-0' : ''
      }`}
    >
      {t('contact')}
    </Link>
  );
}
