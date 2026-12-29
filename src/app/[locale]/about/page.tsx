import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getLocalizedSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { parseAbout, resolveAbout, splitList } from '@/lib/about';
import { cdnMedia } from '@/lib/media';
import { localeAlternates } from '@/lib/seo';
import { aboutPageJsonLd, jsonLdHtml } from '@/lib/structured-data';
import Photo from '@/components/Photo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'about' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: localeAlternates(locale, '/about')
  };
}

export default async function AboutPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  // 로케일 키(about:en 등) 우선, 없으면 한국어(about)로 폴백
  const about = resolveAbout(
    parseAbout(await getLocalizedSiteContent(CONTENT_KEYS.about, locale))
  );
  const titleLines = about.title.split('\n');
  const bodyParas = about.body.split('\n').filter((p) => p.trim());
  const certs = splitList(about.instructorCerts);
  // 구조화 데이터 — 대표(홈·블로그와 같은 @id)에 화면의 자격 목록·사진을 붙여 업체와 잇는다.
  const tFooter = await getTranslations('footer');
  const jsonLd = aboutPageJsonLd({
    locale,
    jobTitle: tFooter('representative'),
    image: about.instructorPhoto ? cdnMedia(about.instructorPhoto) : '',
    credentials: certs
  });

  return (
    // 폭: 메뉴바와 같은 전체 폭(로고~예약 버튼). 글 문단도 같은 폭을 그대로 쓴다(한 줄에 들어가는 문장을 억지로 꺾지 않음).
    <section className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <header className="on-water">
        <h1 className="long" data-edit="about:title">
          {titleLines.map((line, i) => (
            <span key={i} className="block">
              {line}
            </span>
          ))}
        </h1>
        {about.intro && <p className="lead user-text" data-edit="about:intro">{about.intro}</p>}
      </header>

      {about.heroImage && (
        <Photo
          data-edit="about:heroImage"
          src={cdnMedia(about.heroImage)}
          sizes="(max-width: 860px) 66vw, 100vw"
          alt={about.instructorName || '소개 이미지'}
          className="mt-8 aspect-[16/9] w-full rounded-[20px] object-cover lg:aspect-[2/1]"
        />
      )}

      {bodyParas.length > 0 && (
        <div className="user-text on-water reading mt-9 grid gap-4" data-edit="about:body">
          {bodyParas.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}

      {/* 핵심 강점 */}
      {about.strengths.length > 0 && (
        <div className="why strengths on-water mt-14">
          {about.strengths.map((s, i) => (
            <div key={i}>
              <h3 data-edit={`about:strengths.${i}.title`}>{s.title}</h3>
              <p data-edit={`about:strengths.${i}.desc`}>{s.desc}</p>
            </div>
          ))}
        </div>
      )}

      {/* 대표 강사 */}
      {(about.instructorName || about.instructorBody) && (
        <div className="who-card">
          {about.instructorPhoto && (
            <Photo data-edit="about:instructorPhoto" src={cdnMedia(about.instructorPhoto)} alt={about.instructorName} sizes="(max-width: 860px) 66vw, 40vw" loading="lazy" decoding="async" />
          )}
          <div className="min-w-0">
            <div className="on-water">
              {about.instructorName && <h2 data-edit="about:instructorName">{about.instructorName}</h2>}
              {about.instructorRole && <p data-edit="about:instructorRole" className="mt-2 text-[18px] font-extrabold">{about.instructorRole}</p>}
            </div>
            {certs.length > 0 && (
              <ul className="certs" data-panel data-edit="about:instructorCerts">
                {certs.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            )}
            {about.instructorBody && (
              <p className="user-text on-water reading mt-6" data-edit="about:instructorBody">{about.instructorBody}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
