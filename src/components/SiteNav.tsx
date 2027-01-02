'use client';

import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link, routing, type Locale } from '@/i18n/routing';
import { barForLocale } from '@/config/nav.config';
import { CLOSE_MS, hoverDelay, type BarMenu } from '@/lib/hover-menu';
import { LOCALE_LABELS, LOCALE_SHORT, useLocaleSwitch } from './use-locale-switch';

/**
 * 메뉴 — 바다 위에 떠 있는 띠. 휴대폰부터 PC 까지 같은 짜임이다.
 * 띠 안: 투어 | 오키니티 소식(소개·공지·블로그).  띠 밖 오른쪽: 언어 + children(예약 버튼).
 * PC(1280px 이상)는 "투어" 자리에 5종류를 모두 펼쳐 놓고, 그보다 좁으면 "투어" 하나로 줄인다.
 * 투어에 마우스를 올리면 투어 전체가 종류별로 한 번에 펼쳐진다. 마우스가 없으면(태블릿·키보드) 눌러서 펼친다.
 * 확정 시안: docs/design-mockups/20261227-menu/index.html
 */
export default function SiteNav({ current, hasFaq, children }: { current: Locale; hasFaq: boolean; children: ReactNode }) {
  const t = useTranslations('nav');
  const tr = useTranslations('reservation');
  const { tours, more } = barForLocale(current, hasFaq);
  const { isPending, select } = useLocaleSwitch();
  const [open, setOpen] = useState<BarMenu | null>(null);
  const [mark, setMark] = useState<string | null>(null);
  // 투어 판의 링크는 처음부터 HTML에 있다(검색엔진은 펼치지 못한다). 대신 펼치기 전에는 투어 14개 화면을 미리 받지 않는다
  const [met, setMet] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const byMouse = useRef(false);
  const navRef = useRef<HTMLElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const show = useCallback((menu: BarMenu | null, key: string | null = null) => {
    clearTimeout(timer.current);
    if (menu === 'tours') setMet(true);
    setOpen(menu);
    setMark(key);
  }, []);
  const close = useCallback(() => show(null), [show]);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const at = e.target as Node;
      if (!navRef.current?.contains(at) && !langRef.current?.contains(at)) close();
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // 접히는 메뉴 안에 있던 초점은 연 단추로 돌려준다
      const box = [navRef.current, langRef.current].find((b) => b?.contains(document.activeElement));
      box?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
      close();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open, close]);

  /** 메뉴 전체를 감싼 곳: 안에 있으면 닫기를 멈추고, 나가면 잠시 뒤 닫는다 */
  const around = {
    onPointerLeave: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(timer.current);
      timer.current = setTimeout(close, CLOSE_MS);
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) close();
    }
  };
  const stay = { onPointerEnter: () => clearTimeout(timer.current) };

  /** 띠의 버튼 하나 */
  const opener = (menu: BarMenu, key: string | null = null) => ({
    type: 'button' as const,
    'aria-expanded': open === menu && mark === key,
    'aria-controls': `${id}-${menu}`,
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(timer.current);
      const wait = hoverDelay(open, menu);
      if (wait) timer.current = setTimeout(() => show(menu, key), wait);
      else show(menu, key);
    },
    onPointerDown: (e: PointerEvent) => {
      byMouse.current = e.pointerType === 'mouse';
    },
    onClick: (e: React.MouseEvent) => {
      // 마우스는 올린 것만으로 이미 펼쳐져 있다 — 눌렀다고 닫지 않는다. 손가락·키보드는 누를 때마다 펼치고 닫는다.
      const mouse = byMouse.current && e.detail > 0;
      byMouse.current = false;
      if (!mouse && open === menu && mark === key) close();
      else show(menu, key);
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      show(menu, key);
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`#${CSS.escape(`${id}-${menu}`)} ${key && key !== 'all' ? `[data-key="${key}"] ` : ''}:is(a,button)`)?.focus()
      );
    }
  });

  return (
    <>
      <nav ref={navRef} aria-label="주요 메뉴" {...around}>
        <ul className="pill">
          <li className="narrow">
            <button className="pill-item" {...opener('tours', 'all')}>
              {t('tour')}
            </button>
          </li>
          {tours.map((item) => (
            <li key={item.key} className="wide">
              <button className="pill-item" {...opener('tours', item.key)}>
                {t(item.key)}
              </button>
            </li>
          ))}
          {more.length > 1 ? (
            <li className="apart">
              <button className="pill-item" {...opener('more')}>
                {t('more')}
              </button>
              <ul id={`${id}-more`} className="drop" data-open={open === 'more' || undefined} {...stay}>
                {more.map((item) => (
                  <li key={item.key}>
                    <Link href={item.href} onClick={close}>
                      {t(item.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ) : (
            more.map((item) => (
              <li key={item.key} className="apart">
                <Link href={item.href} className="pill-item" onPointerEnter={close}>
                  {t(item.key)}
                </Link>
              </li>
            ))
          )}
        </ul>

        <div id={`${id}-tours`} className="tour-sheet" data-open={open === 'tours' || undefined} data-nosnippet {...stay}>
          {tours.map((item) => (
            <div key={item.key} data-key={item.key} data-on={mark === item.key || undefined} onPointerEnter={(e) => e.pointerType === 'mouse' && open === 'tours' && mark !== 'all' && setMark(item.key)}>
              <b>{t(item.key)}</b>
              <ul>
                {item.children!.map((leaf) => (
                  <li key={leaf.tKey}>
                    <Link href={leaf.href} prefetch={met ? undefined : false} onClick={close}>
                      {t(leaf.tKey)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link href="/reserve" prefetch={met ? undefined : false} onClick={close} className="go narrow">
            <span>
              {t('contact')}
              <small>{tr('menuCtaSub')}</small>
            </span>
          </Link>
        </div>
      </nav>

      <div className="bar-side">
        <div ref={langRef} className="lang" {...around}>
          <button className="lang-now" disabled={isPending} {...opener('lang')} aria-label={`${t('language')}: ${LOCALE_LABELS[current]}`}>
            {LOCALE_SHORT[current]}
          </button>
          <ul id={`${id}-lang`} className="drop" data-open={open === 'lang' || undefined} {...stay}>
            {routing.locales.map((loc) => (
              <li key={loc}>
                <button
                  type="button"
                  lang={loc}
                  aria-current={loc === current ? 'true' : undefined}
                  onClick={() => {
                    close();
                    select(loc);
                  }}
                >
                  {LOCALE_LABELS[loc]}
                </button>
              </li>
            ))}
          </ul>
        </div>
        {children}
      </div>
    </>
  );
}
