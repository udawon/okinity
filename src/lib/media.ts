/**
 * Supabase Storage 공개 미디어 URL을 자사 프록시 경로(/cdn/*)로 바꾼다.
 * /cdn 라우트 핸들러가 immutable 캐시를 입혀 재방문 0요청·엣지 캐시를 가능케 한다.
 * 로컬 경로(/images/...)나 비-Supabase URL은 그대로 둔다(순수 함수, 서버/클라 공용).
 */
const SUPABASE_PUBLIC = /\/storage\/v1\/object\/public\/(.+)$/;

/** 영상 확장자 판별 — 확장자는 업로드 시 원본에서 보존된다. */
const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;

export function isVideoUrl(url: string | undefined | null): boolean {
  return VIDEO_EXT.test(url ?? '');
}

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg)(\?|#|$)/i;

/**
 * 배경 미디어 종류 — 파일 확장자가 우선(업로드 시 원본 확장자 보존). 어드민 "배경 종류" 선택이
 * 파일과 어긋나도(mp4 인데 '이미지') 첫 화면이 깨지지 않게. 확장자로 모를 때만 저장된 선택값.
 */
export function mediaKind(url: string | undefined | null, fallback?: string): 'video' | 'image' {
  if (isVideoUrl(url)) return 'video';
  if (IMAGE_EXT.test(url ?? '')) return 'image';
  return fallback === 'video' ? 'video' : 'image';
}

export function cdnMedia(url: string | undefined | null): string {
  if (!url) return url ?? '';
  // 영상은 프록시를 태우지 않는다. /cdn 라우트는 Range 헤더를 업스트림에 전달하지 않아
  // 항상 200(전체 본문)을 내려주므로 ① 탐색(seek)이 사실상 전체 재다운로드가 되고
  // ② 큰 파일이 서버리스 함수를 통과하며 실행 시간 한도에 걸릴 수 있다.
  // Supabase 원본은 Accept-Ranges(206)와 ETag를 지원한다 — cache-control은 no-cache지만
  // 조건부 요청이 304로 끝나므로 재방문 비용은 왕복 1회뿐이다(실측 확인, 2026-08-06).
  if (isVideoUrl(url)) return url;
  const m = url.match(SUPABASE_PUBLIC);
  return m ? `/cdn/${m[1]}` : url;
}

/** 줄여 보내는 너비 — next.config 의 기본 목록에 있는 값만 쓸 수 있다 */
const PHOTO_WIDTHS = [384, 640, 828, 1200, 1920] as const;
const SHRINKABLE = /^\/(?:cdn|images)\/[^?#]+\.(?:jpe?g|png|webp)$/i;

/** 사진을 이 너비로 줄여 주는 주소. 줄일 수 없는 주소(외부·움직이는 그림 등)면 undefined → 원본을 쓴다. */
export function photoAt(src: string, width: (typeof PHOTO_WIDTHS)[number]): string | undefined {
  return SHRINKABLE.test(src) ? `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75` : undefined;
}

/** 브라우저가 칸 크기에 맞춰 고르게 하는 목록(srcset) */
export function photoSet(src: string): string | undefined {
  return SHRINKABLE.test(src) ? PHOTO_WIDTHS.map((w) => `${photoAt(src, w)} ${w}w`).join(', ') : undefined;
}
