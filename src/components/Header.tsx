import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import type { Locale } from '@/i18n/routing';
import { site } from '@/config/site.config';
import { FAQ_KEY, liveFaq, parseFaq } from '@/lib/faq';
import { getSiteContent } from '@/lib/site-content';
import SiteNav from './SiteNav';
import HeaderShell from './HeaderShell';

export default async function Header({ locale }: { locale: Locale }) {
  const t = await getTranslations('nav');
  const hasFaq = locale === 'ko' && liveFaq(parseFaq(await getSiteContent(FAQ_KEY))).length > 0;

  return (
    <HeaderShell>
      <div className="bar-in">
        <Link href="/" aria-label={site.name} className="brand">
          <Image src="/brand/logo-white.png" alt={site.name} width={819} height={235} priority sizes="140px" className="h-[30px] w-auto sm:h-8 xl:h-9" />
        </Link>
        <SiteNav current={locale} hasFaq={hasFaq}>
          <Link
            href="/reserve"
            className="hidden h-11 items-center whitespace-nowrap rounded-full bg-fin px-5 text-[16px] font-extrabold tracking-tight text-rub transition-colors hover:bg-white sm:inline-flex xl:h-[46px] xl:px-[22px]"
          >
            {t('contact')}
          </Link>
        </SiteNav>
      </div>
    </HeaderShell>
  );
}
