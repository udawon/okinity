import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import {
  blogDescription,
  blogSeoTitle,
  displayTitle,
  groupBlocks,
  koDateLabel,
  parseBlogItems,
  postTourSlug,
  publishedSorted,
  type BlogPost
} from '@/lib/blog';
import { getTourCatalogEntry, resolveTourDetail, tourImages } from '@/lib/tour';
import { cdnMedia } from '@/lib/media';
import { koOnlyAlternates } from '@/lib/seo';
import { blogPostingJsonLd, jsonLdHtml } from '@/lib/structured-data';
import { site } from '@/config/site.config';
import { isAdminPreview } from '@/lib/admin-preview';
import DraftNotice from '@/components/DraftNotice';
import LogRow from '@/components/LogRow';
import Photo from '@/components/Photo';
import BlogBody from '@/components/blog/BlogBody';

export const dynamic = 'force-dynamic';

function formatDate(date: string, locale: string): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return date;
  // 날짜만 저장('YYYY-MM-DD' = UTC 자정) — UTC 로 읽어야 하루 밀림이 없다.
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

/**
 * 초안(비공개)은 어드민 로그인 상태에서만 열린다 — 공개 전 미리보기용.
 * 그 외에는 지금까지와 동일하게 없는 글로 취급한다.
 */
async function loadPosts(id: string): Promise<{ post: BlogPost | null; all: BlogPost[] }> {
  const value = await getSiteContent(CONTENT_KEYS.blog);
  const all = parseBlogItems(value?.items);
  const post = all.find((p) => p.id === id) ?? null;
  if (!post) return { post: null, all };
  if (post.published) return { post, all };
  return { post: (await isAdminPreview()) ? post : null, all };
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { post } = await loadPosts(id);
  const tourSlug = post ? postTourSlug(post) : null;
  return {
    // 검색 제목에만 날짜 — 같은 제목("푸른동굴 투어")의 글이 많아 구분용(화면 제목은 그대로)
    title: post ? blogSeoTitle(post) : '블로그',
    description: post ? blogDescription(post, (tourSlug && getTourCatalogEntry(tourSlug)?.name) || null) : undefined,
    // 초안은 어드민에게만 보이지만, 색인 대상이 아님을 명시해 둔다.
    ...(post && !post.published ? { robots: { index: false, follow: false } } : {}),
    // 블로그는 한국어 전용 — EN/JA 대체 주소를 선언하지 않는다(사이트맵과 일치)
    alternates: koOnlyAlternates(`/blog/${id}`)
  };
}

export default async function BlogPostPage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  // 블로그·공지는 한국어 콘텐츠 전용 — EN/JA에서는 홈으로 보낸다(메뉴에서도 숨김).
  if (locale !== 'ko') redirect(`/${locale}`);
  setRequestLocale(locale);

  const { post, all } = await loadPosts(id);
  if (!post) notFound();

  const title = displayTitle(post.title) || '(제목 없음)';
  const groups = groupBlocks(post.blocks);
  const photoCount = groups.reduce((n, g) => n + (g.kind === 'photos' ? g.photos.length : 0), 0);
  const videoCount = groups.filter((g) => g.kind === 'video').length;

  // 이 날의 투어 — 어드민 지정 또는 제목 추론. 투어 사진·요약은 한국어 투어 상세에서.
  const tourSlug = postTourSlug(post);
  const tourEntry = tourSlug ? getTourCatalogEntry(tourSlug) : undefined;
  const tourDetail = tourEntry ? resolveTourDetail(tourEntry.slug, await getSiteContent(CONTENT_KEYS.tour(tourEntry.slug))) : null;
  const tourCover = tourDetail ? tourImages(tourDetail)[0] : undefined;

  // 이전(더 오래된) · 다음(더 최근) 글, 그리고 다른 기록 — 공개글 최신순 기준
  const list = publishedSorted(all);
  const pos = list.findIndex((p) => p.id === post.id);
  const newer = pos > 0 ? list[pos - 1] : null;
  const older = pos >= 0 && pos < list.length - 1 ? list[pos + 1] : null;
  const others = list
    .filter((p) => p.id !== post.id && p.id !== newer?.id && p.id !== older?.id)
    .filter((p) => !tourSlug || postTourSlug(p) === tourSlug)
    .slice(0, 3);

  // 구조화 데이터 — 작성일·작성자(대표와 같은 사람)·이 날의 투어. 화면에 보이는 정보만.
  const jsonLd = blogPostingJsonLd({
    id: post.id,
    headline: title,
    date: post.date,
    description: blogDescription(post, tourEntry?.name ?? null),
    images: groups.flatMap((g) => (g.kind === 'photos' ? g.photos.map((p) => cdnMedia(p.url)) : [])).slice(0, 5),
    tour: tourEntry ? { slug: tourEntry.slug, name: tourEntry.name } : null
  });
  // 사진 설명이 없을 때의 대체 문구 — 같은 제목의 글이 많아 날짜까지(예: 푸른동굴 투어 2026년 11월 5일 사진 1)
  const photoAltBase = [title, koDateLabel(post.date)].filter(Boolean).join(' ');

  return (
    <article className="page" data-edit={`go:blog/${post.id}`}>
      {post.published && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      )}
      {!post.published && <DraftNotice editHref={`/admin/blog/${post.id}`} />}

      <header className="on-water">
        <p className="crumb">
          <Link href="/blog">오늘의 오키니티</Link>
        </p>
        <h1 className="user-text">{title}</h1>
        <p className="meta">
          {post.date && <span>{formatDate(post.date, locale)}</span>}
          {/* 작성자 — 소개 페이지의 "허범영 A.K.A 포뇨강사"로 연결(구조화 데이터의 author 와 같은 사람) */}
          <Link href="/about">{site.representative.byline}</Link>
          {(photoCount > 0 || videoCount > 0) && (
            <span>
              {[photoCount > 0 && `사진 ${photoCount}장`, videoCount > 0 && `영상 ${videoCount}개`].filter(Boolean).join(' · ')}
            </span>
          )}
          {tourEntry && <Link href={`/tours/${tourEntry.slug}`}>{tourEntry.name}</Link>}
        </p>
      </header>

      <BlogBody groups={groups} title={photoAltBase} />

      {tourEntry && tourDetail && (
        <section className="tour-card" data-panel>
          {tourCover && (
            <Photo src={cdnMedia(tourCover)} alt="" sizes="(max-width: 860px) 62vw, 50vw" loading="lazy" decoding="async" />
          )}
          <div>
            <p className="field-label">이 날의 투어</p>
            <h2>{tourEntry.name}</h2>
            {tourDetail.published && tourDetail.summary && <p className="mt-2 text-[17px] leading-relaxed">{tourDetail.summary}</p>}
            <div className="mt-6 flex flex-wrap gap-2.5 pb-1.5">
              <Link href={`/reserve?tour=${tourEntry.slug}`} className="go">
                이 투어 예약 문의하기
              </Link>
              <Link href={`/tours/${tourEntry.slug}`} className="go go-alt !bg-key">
                투어 자세히 보기
              </Link>
            </div>
          </div>
        </section>
      )}

      {(older || newer) && (
        <nav aria-label="다른 글" className="turns">
          {older && (
            <div>
              <h2 className="on-water">이전 기록</h2>
              <div className="face log" data-panel>
                <LogRow post={older} />
              </div>
            </div>
          )}
          {newer && (
            <div>
              <h2 className="on-water">다음 기록</h2>
              <div className="face log" data-panel>
                <LogRow post={newer} />
              </div>
            </div>
          )}
        </nav>
      )}

      {others.length > 0 && (
        <section className="mt-10">
          <h2 className="on-water mb-3 text-[20px] font-extrabold">{tourEntry ? `${tourEntry.name} 다른 기록` : '다른 기록'}</h2>
          <div className="face log posts" data-panel>
            {others.map((p) => (
              <LogRow key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
