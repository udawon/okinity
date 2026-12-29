import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import { getSupabaseAdmin, MEDIA_BUCKET } from './supabase/server';
import { localizedContentKey, normalizeContentKeys, orEmpty, rowsToContentMap } from './content-read';
import { practiceMode } from './practice-mode';
import { withPractice } from './practice-state';
import { changePractice, readPractice } from './practice';

/**
 * 콘텐츠 오버라이드 레이어 — content/*.md(기본값) 위에 어드민 편집분을 덮어쓴다.
 *
 * site_content 테이블(key-value JSONB)에서 읽고, 메인 페이지는 md + 오버라이드를 머지.
 * Supabase 미설정 시 모든 읽기는 빈 값 → 메인은 md 기본값만 사용(정상 동작).
 */

export type Json = Record<string, unknown>;

/** 영역별 콘텐츠 키. */
export const CONTENT_KEYS = {
  hero: 'hero',
  gallery: 'gallery',
  schedule: 'schedule',
  blog: 'blog',
  /** 공지사항. value: { items: NoticePost[] } */
  notice: 'notice',
  /** 홈 투어 카테고리 카드 이미지(다이빙·PADI·낚시·스노클링). value: { images: { [id]: url } } */
  homeTours: 'home_tours',
  /** 하위 투어 상세 콘텐츠. value: TourDetail. 목록은 코드 카탈로그(lib/tour) 고정. */
  tour: (slug: string) => `tour:${slug}`,
  /** 낚시 공통 클래스(미들/럭셔리). value: TourClasses. 4개 낚시 투어 상세에 공통 적용(동기화). */
  fishingClasses: 'fishing_classes',
  /** 예약 정산(확정일+금액 ₩/¥). value: { items: { [id]: InquirySettlement } }. 어드민 전용, DB 컬럼 대체. */
  inquirySettlement: 'inquiry_settlement',
  /** 소개(About) 페이지 콘텐츠. value: AboutContent(lib/about). */
  about: 'about',
  /** 투어별 기준 단가(운영 보드 예상매출용, 고객 비노출). value: { prices: { [slug]: number } } */
  tourPrices: 'tour_prices',
  /** 투어별 가능 시간대(예약 폼 선택지). value: { times: { [slug]: string[] } }. 비면 '개별 문의' 안내. */
  tourTimes: 'tour_times',
  /** 투어 공통 안내(환불·안전). value: TourNotices(lib/tour-notices). 언어별 키, 한국어 폴백 없음(언어별 기본 문구). */
  tourNotices: 'tour_notices',
  product: (slug: string) => `product:${slug}`
} as const;

// ── 콘텐츠 다국어 ─────────────────────────────────────────────────────
// ko(기본)는 무접미사 키, en/ja는 `${key}:${locale}` 키에 저장한다.
// 조회는 로케일 키 우선 → 없으면 기본(ko) 키로 폴백 — 미번역 콘텐츠는 한국어가 보인다.

export const CONTENT_LOCALES = ['ko', 'en', 'ja'] as const;
export type ContentLocale = (typeof CONTENT_LOCALES)[number];

export function isContentLocale(v: unknown): v is ContentLocale {
  return typeof v === 'string' && (CONTENT_LOCALES as readonly string[]).includes(v);
}

/** 로케일별 저장 키. ko는 기존 키 그대로(하위 호환). 순수 모듈(content-read)에 두고 여기서 다시 내보낸다. */
export { localizedContentKey };

/** 로케일 우선 조회 — `${key}:${locale}` 값이 있으면 그것을, 없으면 기본(ko) 키 값으로 폴백. */
export async function getLocalizedSiteContent(key: string, locale: string): Promise<Json | null> {
  if (locale === 'ko') return getSiteContent(key);
  const localized = localizedContentKey(key, locale);
  const map = await getSiteContentMap([key, localized]);
  return (map[localized] ?? map[key] ?? null) as Json | null;
}

/**
 * 투어 상세 저장본 조회기 — 한 번에 읽어 둔 map 에서 투어별 한국어 저장본(base)과
 * 이 언어 저장본(local, 없으면 한국어)을 꺼낸다. lib/tour 의 reserveOptionsFor 에 넘긴다.
 */
export function tourDocsIn(
  map: Record<string, unknown>,
  locale: string
): (slug: string) => { base: unknown; local: unknown } {
  return (slug) => {
    const key = CONTENT_KEYS.tour(slug);
    return { base: map[key], local: map[localizedContentKey(key, locale)] ?? map[key] };
  };
}

// ── 저장소 장애 대비: 마지막 정상값 유지 ─────────────────────────────────
// 2026-10 Supabase 용량 정지 때 읽기가 모두 실패 → 빈 값 → 사이트가 초기 문구("(대표 강사 이름)")로
// 돌아간 것처럼 보였다. 읽기 결과를 Next 데이터 캐시에 두고(unstable_cache):
// - 60초가 지나면 다음 요청이 옛 값을 보여주며 뒤에서 새로 읽는다. 그 읽기가 실패하면 옛 값을 계속 쓴다.
// - 저장(setSiteContent)은 태그를 무효화해 어드민 수정이 즉시 반영된다(같은 요청 안의 재조회 포함).
// - 캐시가 비어 있을 때 장애가 나면 예전처럼 빈 값(orEmpty) → 기본값으로 뜬다.

/** site_content 읽기 캐시 태그 — 모든 저장이 무효화한다. */
const SITE_CONTENT_TAG = 'site-content';

/** 캐시되는 실제 조회. 실패는 throw(rowsToContentMap) — 빈 값이 정상값으로 캐시되지 않게. */
const readContentMap = unstable_cache(
  async (keys: string[] | null): Promise<Record<string, Json>> => {
    let query = getSupabaseAdmin()!.from('site_content').select('key, value');
    if (keys) query = query.in('key', keys);
    return rowsToContentMap(await query);
  },
  ['site-content-map'],
  { tags: [SITE_CONTENT_TAG], revalidate: 60 }
);

/** 여러 키를 한 번에 조회(메인 페이지용). 키 생략 시 전체. */
export async function getSiteContentMap(keys?: string[]): Promise<Record<string, Json>> {
  const wanted = normalizeContentKeys(keys);
  // 연습판 — 실제 글은 읽기만 하고, 이 브라우저가 연습으로 저장한 글을 그 위에 덮어 보인다
  const practice = practiceMode() ? (await readPractice()).state : null;
  const real = getSupabaseAdmin() ? await orEmpty(() => readContentMap(wanted), {}, 'site_content') : {};
  return practice ? withPractice(real, practice, wanted) : real;
}

/** 단일 키 조회. 없으면 null. */
export async function getSiteContent(key: string): Promise<Json | null> {
  const map = await getSiteContentMap([key]);
  return map[key] ?? null;
}

/**
 * 목록에 하나를 넣거나 고치기 전의 조회 — 캐시를 거치지 않고, 못 읽으면 던진다.
 * getSiteContent 는 장애 때 빈 값을 주므로, 그 위에 저장하면 쌓인 글이 통째로 사라진다.
 */
export async function readForEdit(key: string): Promise<Json | null> {
  if (practiceMode()) return getSiteContent(key);
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error('Supabase가 설정되지 않았습니다.');
  const res = await sb.from('site_content').select('key, value').eq('key', key);
  if (res.error || !res.data) throw new Error('지금 저장된 글을 읽지 못해 저장을 멈췄어요. 잠시 뒤 다시 눌러 주세요.');
  return (rowsToContentMap(res)[key] as Json | undefined) ?? null;
}

/** 단일 키 저장(upsert). 어드민 서버액션 전용. Supabase 미설정 시 에러. */
export async function setSiteContent(key: string, value: Json): Promise<void> {
  if (practiceMode()) return changePractice((s) => void (s.content[key] = value));
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error('Supabase가 설정되지 않았습니다. (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)');
  const { error } = await sb.from('site_content').upsert({ key, value });
  if (error) throw new Error(`콘텐츠 저장 실패: ${error.message}`);
  revalidateTag(SITE_CONTENT_TAG);
}

/**
 * 미디어(이미지·동영상) 업로드용 서명 URL 발급 → 브라우저가 Supabase로 직접 PUT 한다.
 * 어드민 서버액션 전용. pathPrefix 예) 'hero', 'blog', 'notice'
 *
 * 파일 본문을 서버액션으로 받지 않는 이유: Vercel 서버리스 함수의 요청 본문 한도(4.5MB)에
 * 걸려 영상은 사실상 업로드가 불가능하다(next.config 의 bodySizeLimit 을 올려도 플랫폼 한도가
 * 우선). 서명 URL은 토큰이 쿼리에 실려 있어 브라우저에 API 키를 노출하지 않는다.
 *
 * 파일명은 매 업로드 고유(타임스탬프-랜덤)라 내용이 불변 — /cdn 프록시가 1년 immutable 캐시를
 * 입혀도 안전하다(교체 시 새 URL이 생긴다).
 */
export async function createSignedUpload(
  filename: string,
  pathPrefix: string
): Promise<{ uploadUrl: string; publicUrl: string }> {
  const safeExt = (filename.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (practiceMode()) {
    const url = `/practice-media/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
    return { uploadUrl: url, publicUrl: url };
  }
  const sb = getSupabaseAdmin();
  if (!sb) throw new Error('Supabase가 설정되지 않았습니다.');
  const safePrefix = pathPrefix.replace(/[^a-z0-9/_-]/gi, '') || 'misc';
  const objectPath = `${safePrefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
  const { data, error } = await sb.storage.from(MEDIA_BUCKET).createSignedUploadUrl(objectPath);
  if (error || !data) throw new Error(`업로드 URL 발급 실패: ${error?.message ?? '알 수 없는 오류'}`);
  return {
    uploadUrl: data.signedUrl,
    publicUrl: sb.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath).data.publicUrl
  };
}

/** value에서 비어있지 않은 필드만 추려 base 위에 머지(빈 문자열/undefined는 무시). */
export function mergeOverride<T extends Json>(base: T, override: Json | null | undefined): T {
  if (!override) return base;
  const out: Json = { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    out[k] = v;
  }
  return out as T;
}
