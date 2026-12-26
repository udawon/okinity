'use client';

import { Fragment, useRef, useState, useId, type KeyboardEvent } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/routing';
import { navForLocale, type NavItem } from '@/config/nav.config';

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NavDropdown({ item }: { item: NavItem }) {
  const t = useTranslations('nav');
  const [open, setOpen] = useState(false);
  const liRef = useRef<HTMLLIElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // 포커스가 항목(버튼+메뉴) 바깥으로 나가면 닫기 — 키보드 탭아웃 대응
  const onBlur = (e: React.FocusEvent<HTMLLIElement>) => {
    if (!liRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
  };

  const onButtonKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      // 다음 프레임에 첫 메뉴 항목으로 포커스
      requestAnimationFrame(() => {
        liRef.current?.querySelector<HTMLAnchorElement>('[role="menuitem"]')?.focus();
      });
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      btnRef.current?.focus();
    }
  };

  return (
    <li
      ref={liRef}
      className="relative shrink-0"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={onBlur}
    >
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onButtonKeyDown}
        className="flex min-h-11 items-center gap-1 whitespace-nowrap transition-colors hover:text-fin aria-expanded:text-fin"
      >
        {t(item.key)}
        <Caret open={open} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t(item.key)}
          onKeyDown={onMenuKeyDown}
          className="absolute -left-4 top-full min-w-[15rem] pt-2"
        >
          <div className="overflow-hidden rounded-xl bg-rub py-2 shadow-[0_18px_44px_rgba(0,0,0,0.5)]">
            {item.children!.map((leaf) => (
              <Link
                key={leaf.tKey}
                href={leaf.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block px-4 py-2.5 text-[16px] text-white transition-colors hover:bg-fin hover:text-rub focus:bg-fin focus:text-rub focus:outline-none"
              >
                {t(leaf.tKey)}
              </Link>
            ))}
            {item.hub && (
              <Link
                href={item.hub}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="mt-1 flex items-center gap-1.5 bg-rub2 px-4 py-3 text-sm font-extrabold text-white transition-colors hover:bg-fin hover:text-rub focus:bg-fin focus:text-rub focus:outline-none"
              >
                {t('viewAll')}
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export default function DesktopNav() {
  const t = useTranslations('nav');
  const locale = useLocale();
  return (
    <nav className="hidden xl:block" aria-label="주요 메뉴">
      <ul className="flex items-center gap-x-[22px] text-[16px] tracking-tight text-white min-[1400px]:gap-x-8 2xl:gap-x-[38px]">
        {navForLocale(locale).map((item) => (
          <Fragment key={item.key}>
            {item.children ? (
              <NavDropdown item={item} />
            ) : (
              <li className="shrink-0">
                <Link href={item.href} className="inline-flex min-h-11 items-center whitespace-nowrap transition-colors hover:text-fin">
                  {t(item.key)}
                </Link>
              </li>
            )}
          </Fragment>
        ))}
      </ul>
    </nav>
  );
}
