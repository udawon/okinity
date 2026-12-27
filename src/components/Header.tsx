import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import { site } from '@/config/site.config';
import MobileNav from './MobileNav';
import DesktopNav from './DesktopNav';
import HeaderShell from './HeaderShell';

export default async function Header({ locale }: { locale: Locale }) {
  const t = await getTranslations('nav');

  return (
    <HeaderShell>
      <div className="bar-in">
        <Link href="/" aria-label={site.name} className="brand">
          <Image src="/brand/logo-white.png" alt={site.name} width={819} height={235} priority sizes="140px" className="h-8 w-auto xl:h-9" />
        </Link>
        <DesktopNav current={locale}>
          <Link
            href="/reserve"
            className="hidden h-11 items-center whitespace-nowrap rounded-full bg-fin px-5 text-[16px] font-extrabold tracking-tight text-rub transition-colors hover:bg-white sm:inline-flex xl:h-[46px] xl:px-[22px]"
          >
            {t('contact')}
          </Link>
          <MobileNav current={locale} />
        </DesktopNav>
      </div>
    </HeaderShell>
  );
}
