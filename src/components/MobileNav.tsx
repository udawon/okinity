'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, type Locale } from '@/i18n/routing';
import { navForLocale } from '@/config/nav.config';
import LocaleSwitcher from './LocaleSwitcher';

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {open ? (
        <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 9h18M8 3v3M16 3v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m8.5 14 2.2 2.2L15.5 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowRight({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function MobileNav({ current }: { current: Locale }) {
  const t = useTranslations('nav');
  const tr = useTranslations('reservation');
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const close = () => {
    setOpen(false);
    setExpanded(null);
  };

  // 메뉴가 화면을 덮는 동안 뒤쪽 바다가 같이 밀리지 않게 잠그고, Esc 로 닫는다
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        type="button"
        aria-label="메뉴"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-key text-white"
      >
        <MenuIcon open={open} />
      </button>

      {open && (
        <div className="menu-panel absolute inset-x-0 top-[var(--bar)] h-[calc(100dvh-var(--bar))] overflow-y-auto overscroll-contain bg-rub">
          <nav className="flex flex-col px-[var(--pad)] pb-10 pt-2 text-[23px] font-extrabold tracking-tight text-white" aria-label="주요 메뉴">
            {navForLocale(current).map((item) =>
              item.children ? (
                <div key={item.key} className="border-b-[5px] border-[#050708]">
                  <button
                    type="button"
                    aria-expanded={expanded === item.key}
                    onClick={() => setExpanded((v) => (v === item.key ? null : item.key))}
                    className="flex min-h-[56px] w-full items-center justify-between text-left transition-colors aria-expanded:text-fin"
                  >
                    {t(item.key)}
                    <Caret open={expanded === item.key} />
                  </button>
                  {expanded === item.key && (
                    <ul className="pb-2">
                      {item.children.map((leaf) => (
                        <li key={leaf.tKey}>
                          <Link
                            href={leaf.href}
                            onClick={close}
                            className="flex min-h-[48px] items-center rounded-lg pl-3 text-[18px] font-medium text-white transition-colors active:bg-fin active:text-rub"
                          >
                            {t(leaf.tKey)}
                          </Link>
                        </li>
                      ))}
                      {item.hub && (
                        <li>
                          <Link
                            href={item.hub}
                            onClick={close}
                            className="flex min-h-[48px] items-center rounded-lg pl-3 text-[18px] font-extrabold text-fin"
                          >
                            {t('viewAll')}
                          </Link>
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              ) : (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={close}
                  className="flex min-h-[56px] items-center border-b-[5px] border-[#050708] transition-colors active:text-fin"
                >
                  {t(item.key)}
                </Link>
              )
            )}

            <div className="pt-5">
              <LocaleSwitcher current={current} />
            </div>

            {/* 핵심 전환 CTA — 언어 선택 아래에 강조 배치 */}
            <Link
              href="/reserve"
              onClick={close}
              className="go group mt-5 !justify-start gap-3 !px-4 py-3 text-left"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center">
                <CalendarIcon className="h-7 w-7" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[19px] font-extrabold leading-tight">{t('contact')}</span>
                <span className="mt-1 block text-[14px] font-medium leading-tight">
                  {tr('menuCtaSub')}
                </span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
