'use client';

import { useTransition } from 'react';
import { usePathname, useRouter, routing, type Locale } from '@/i18n/routing';

// 선택지 라벨은 언어 이름으로 통일(한국어/English/日本語) — 코드·이름 혼용 방지.
export const LOCALE_LABELS: Record<Locale, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語'
};
/** PC 메뉴의 언어 버튼에 쓰는 짧은 이름 */
export const LOCALE_SHORT: Record<Locale, string> = {
  ko: 'KO',
  en: 'EN',
  ja: 'JA'
};

/** 보던 화면 그대로 언어만 바꾼다 */
export function useLocaleSwitch() {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const select = (next: Locale) => startTransition(() => router.replace(pathname, { locale: next }));
  return { isPending, select };
}

/** 휴대폰 메뉴의 언어 버튼 3개. PC 는 DesktopNav 가 예약 버튼 옆에 둔다. */
export default function LocaleSwitcher({ current }: { current: Locale }) {
  const { isPending, select } = useLocaleSwitch();
  return (
    <div className="flex items-center gap-1.5" aria-label="언어 선택">
      {routing.locales.map((loc) => (
        <button
          key={loc}
          type="button"
          onClick={() => select(loc)}
          disabled={isPending}
          aria-current={loc === current ? 'true' : undefined}
          className={`min-h-11 whitespace-nowrap rounded-[10px] px-4 text-[16px] font-extrabold transition-colors disabled:opacity-50 ${
            loc === current
              ? 'bg-white text-rub'
              : 'bg-key text-white hover:bg-[#3d4a51]'
          }`}
        >
          {LOCALE_LABELS[loc]}
        </button>
      ))}
    </div>
  );
}
