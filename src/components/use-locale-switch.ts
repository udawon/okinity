'use client';

import { useTransition } from 'react';
import { usePathname, useRouter, type Locale } from '@/i18n/routing';

// 선택지 라벨은 언어 이름으로 통일(한국어/English/日本語) — 코드·이름 혼용 방지.
export const LOCALE_LABELS: Record<Locale, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語'
};
/** 메뉴의 언어 버튼에 쓰는 짧은 이름 */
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
