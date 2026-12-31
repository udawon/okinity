import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';

export default async function NotFound() {
  const t = await getTranslations('nav');
  return (
    <section className="page flex min-h-[calc(100svh-var(--bar))] flex-col items-start justify-center" data-open-sea>
      <h1 className="on-water num !text-[clamp(120px,22vw,300px)]">404</h1>
      <p className="on-water mt-8 text-[18px] leading-relaxed">페이지를 찾을 수 없습니다 / Page not found / ページが見つかりません</p>
      <Link href="/" className="go mt-8 min-w-40">
        {t('home')}
      </Link>
    </section>
  );
}
