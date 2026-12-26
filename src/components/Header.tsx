import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import { site } from '@/config/site.config';
import LocaleSwitcher from './LocaleSwitcher';
import MobileNav from './MobileNav';
import DesktopNav from './DesktopNav';
import HeaderShell from './HeaderShell';
import BreathButton from './sea/BreathButton';

export default async function Header({ locale }: { locale: Locale }) {
  const t = await getTranslations('nav');

  return (
    <HeaderShell>
      <div className="flex h-full items-center gap-3 px-[var(--pad)]">
        <Link href="/" aria-label={site.name} className="mr-auto inline-flex shrink-0 items-center">
          <Image
            src="/brand/logo-white.png"
            alt={site.name}
            width={819}
            height={235}
            priority
            sizes="140px"
            className="h-8 w-auto xl:h-9"
          />
        </Link>

        {/* 데스크탑 내비 (카테고리 드롭다운). 항목은 nowrap·shrink-0로 줄바꿈 방지. */}
        <DesktopNav />

        <BreathButton className="xl:ml-3" />
        {/* 데스크탑은 폭 절약을 위해 컴팩트(글로브 드롭다운) 언어전환기 */}
        <div className="hidden xl:block">
          <LocaleSwitcher current={locale} variant="compact" />
        </div>
        <Link
          href="/reserve"
          className="hidden h-11 items-center whitespace-nowrap rounded-[10px] bg-fin px-5 text-[16px] font-extrabold tracking-tight text-rub transition-colors hover:bg-white sm:inline-flex"
        >
          {t('contact')}
        </Link>
        <MobileNav current={locale} />
      </div>
    </HeaderShell>
  );
}
