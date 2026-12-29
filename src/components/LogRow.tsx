import { Link } from '@/i18n/routing';
import { type BlogPost, coverOf, displayTitle, postTourSlug } from '@/lib/blog';
import { cdnMedia } from '@/lib/media';
import { getTourCatalogEntry } from '@/lib/tour';
import Photo from './Photo';

/** 블로그 한 줄 — 사진 · 날짜(크게) · 투어 이름 · 제목. 홈과 블로그 목록이 함께 쓴다. */
export default function LogRow({ post }: { post: BlogPost }) {
  const cover = coverOf(post);
  const title = displayTitle(post.title) || '(제목 없음)';
  const slug = postTourSlug(post);
  const tour = slug ? getTourCatalogEntry(slug)?.name : undefined;
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(post.date);
  return (
    <Link href={`/blog/${post.id}`} data-edit={`go:blog/${post.id}`} aria-label={[post.date, tour, title].filter(Boolean).join(' ')}>
      {cover ? (
        <Photo className="thumb" src={cdnMedia(cover)} alt="" sizes="(max-width: 860px) 62vw, 32vw" loading="lazy" decoding="async" />
      ) : (
        <span className="thumb" aria-hidden />
      )}
      <span className="num">
        {date ? (
          <>
            {Number(date[2])}.{Number(date[3])}
            <small>{date[1]}</small>
          </>
        ) : (
          post.date
        )}
      </span>
      <span className="tx">
        {tour && tour !== title && <span className="c">{tour}</span>}
        <h3 className="user-text line-clamp-2">{title}</h3>
      </span>
    </Link>
  );
}
