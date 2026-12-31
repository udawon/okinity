import { Fragment } from 'react';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { site } from '@/config/site.config';

/** 앱 아이콘 타일 — 채널 브랜드색 스퀘어클 위에 글리프를 얹어 '실제 앱 아이콘'처럼 보이게 한다. */
function AppTile({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-[8px] ${bg}`}
    >
      {children}
    </span>
  );
}

/** 이메일 앱 아이콘 — 브랜드 스카이블루 타일 + 흰색 봉투. */
function MailTile() {
  return (
    <AppTile bg="bg-[#2f7fd4]">
      <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" className="h-[13px] w-[13px]">
        <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
        <path d="m3.5 8 8.5 5.5 8.5-5.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </AppTile>
  );
}

/** 카카오톡 앱 아이콘 — 카카오 옐로 타일 + 브라운 말풍선. */
function KakaoTile() {
  return (
    <AppTile bg="bg-[#FEE500]">
      <svg viewBox="0 0 24 24" fill="#3C1E1E" className="h-[13px] w-[13px]">
        <path d="M12 4.3C6.9 4.3 2.75 7.5 2.75 11.46c0 2.54 1.7 4.77 4.27 6.03-.19.64-.67 2.3-.77 2.66-.12.45.17.44.35.32.14-.09 2.23-1.5 3.13-2.11.74.11 1.5.16 2.27.16 5.1 0 9.25-3.2 9.25-7.16S17.1 4.3 12 4.3z" />
      </svg>
    </AppTile>
  );
}

/** LINE 앱 아이콘 — LINE 그린 타일 + 흰색 말풍선. */
function LineTile() {
  return (
    <AppTile bg="bg-[#06C755]">
      <svg viewBox="0 0 24 24" fill="#ffffff" className="h-[14px] w-[14px]">
        <path d="M12 4.2C6.76 4.2 2.5 7.66 2.5 11.92c0 3.82 3.38 7.02 7.94 7.63.31.07.73.2.84.47.1.24.06.62.03.86l-.13.8c-.04.24-.19.94.83.51 1.02-.43 5.49-3.23 7.49-5.53 1.38-1.51 2-3.05 2-4.74C21.5 7.66 17.24 4.2 12 4.2z" />
      </svg>
    </AppTile>
  );
}

function InstagramTile() {
  return (
    <AppTile bg="bg-gradient-to-br from-[#feda75] via-[#d62976] to-[#4f5bd5]">
      <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" className="h-[14px] w-[14px]" aria-hidden>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="0.6" fill="#ffffff" stroke="none" />
      </svg>
    </AppTile>
  );
}

/** 문의 한 줄 — 앱 아이콘 + 이름. 누르기 쉽게 한 줄 전체가 48px 이상. */
function ContactRow({
  href,
  label,
  external,
  children
}: {
  href: string;
  label: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="group flex min-h-[52px] items-center gap-3 rounded-[10px] bg-key px-4 text-[16px] font-extrabold tracking-tight text-white transition-colors hover:bg-white hover:text-rub"
    >
      {children}
      <span>{label}</span>
    </a>
  );
}

/** 하단 주소 — 같은 등록 주소를 읽는 사람의 순서로(영어·일본어), 한국어는 등록 표기 그대로. */
function addressIn(locale: string): readonly string[] {
  if (locale === 'en' || locale === 'ja') return site.address.local[locale];
  return [site.address.postal, site.address.line];
}

/** 하단 대표 표기 — 언어별(한국·일본 이름 병기). 알 수 없는 언어는 한국어 표기. */
function representativeIn(locale: string): string {
  const r = site.representative;
  return locale === 'en' ? r.en : locale === 'ja' ? r.ja : r.ko;
}

export default async function Footer() {
  const t = await getTranslations('footer');
  const locale = await getLocale();
  const telHref = `tel:${site.phone.replace(/[^+\d]/g, '')}`;

  return (
    <footer className="relative mt-20 bg-rub">
      <div className="flex flex-col gap-9 px-[var(--pad)] pb-28 pt-11 lg:flex-row lg:items-start lg:justify-between lg:pb-14">
        <div>
          <Image
            src="/brand/logo-white.png"
            alt={site.name}
            width={819}
            height={235}
            sizes="180px"
            className="h-10 w-auto sm:h-11"
          />
          <address className="mt-5 text-[16px] not-italic leading-[1.7] text-fog">
            {addressIn(locale).map((line) => (
              <Fragment key={line}>
                {line}
                <br />
              </Fragment>
            ))}
            <a href={telHref} className="text-white transition-colors hover:text-fin">
              {site.phone}
            </a>
            <br />
            {t('representative')} {representativeIn(locale)}
          </address>
          <p className="mt-4 text-[14px] text-fog">{t('rights', { year: new Date().getFullYear() })}</p>
        </div>

        <div className="w-full lg:w-auto">
          <p className="mb-3 text-[16px] text-fog">{t('contactUs')}</p>
          <div className="grid grid-cols-2 gap-[5px] lg:w-[440px]">
            <ContactRow href={`mailto:${site.contact.email}`} label={t('email')}>
              <MailTile />
            </ContactRow>
            {site.contact.kakaoChannel && (
              <ContactRow href={site.contact.kakaoChannel} label={t('kakao')} external>
                <KakaoTile />
              </ContactRow>
            )}
            {site.contact.line && (
              <ContactRow href={site.contact.line} label={t('line')} external>
                <LineTile />
              </ContactRow>
            )}
            {site.contact.instagram && (
              <ContactRow href={site.contact.instagram} label={t('instagram')} external>
                <InstagramTile />
              </ContactRow>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
