import { ACTIVITIES } from '@/components/ocean-home-data';
import { MOMENTS } from '@/components/home/moment-photos';
import { HOME_CONTENT_KEYS } from './home-content';
import { HOME_MOMENTS_KEY } from './home-moments';
import { getTourCatalogEntry } from './tour';

/**
 * 손님 화면의 이름표(data-edit) → 어드민에서 고칠 칸. 순수 함수.
 * 여기 적힌 칸만 열리고 저장된다 — 이름표를 꾸며 보내도 다른 자료는 건드릴 수 없다.
 *
 *   hero:title · card:cards.diving.desc · tour/kerama-dive:summary   글·사진 한 칸
 *   tour/kerama-dive:#price                                        투어 양식의 한 구역
 *   go:blog/{id} · go:schedule …                                  다른 곳에서 고치는 것
 */
export type Path = (string | number)[];

/** 투어 양식(TourEditor)의 구역 */
export const TOUR_PARTS = { facts: '한눈에 보는 칸', photos: '사진', price: '요금과 옵션', steps: '진행 순서', included: '포함 사항', body: '자세한 안내', notices: '환불 · 안전 안내' } as const;
export type TourPart = keyof typeof TOUR_PARTS;

export type ScreenField =
  | { kind: 'text'; key: string; path: Path; label: string; lines: boolean; max: number; note?: string }
  | { kind: 'photo'; key: string; path: Path; label: string; prefix: string; video?: boolean; moment?: string; note?: string }
  | { kind: 'part'; slug: string; part: TourPart; label: string }
  | { kind: 'go'; href: string; label: string; why: string };

const EMPTY_NOTE = '비우고 저장하면 처음 글로 돌아가요.';
const GONE_NOTE = '비우고 저장하면 안 보여요.';

const text = (key: string, path: Path, label: string, lines = false, max = 200, note?: string): ScreenField => ({ kind: 'text', key, path, label, lines, max, note });

const HERO: Record<string, [string, boolean?]> = {
  eyebrow: ['첫 화면 작은 글'],
  title: ['첫 화면 제목', true],
  subtitle: ['첫 화면 소개', true],
  ctaReserve: ['예약 단추 글'],
  ctaExplore: ['둘러보기 단추 글']
};
const CARD: Record<string, [string, boolean?]> = { title: ['투어 이름'], tagline: ['투어 한마디'], desc: ['투어 설명', true] };
const ABOUT: Record<string, [string, boolean?, number?]> = {
  title: ['소개 제목', true],
  intro: ['소개 첫 문장', true, 600],
  body: ['소개 글', true, 6000],
  instructorName: ['강사 이름'],
  instructorRole: ['강사 한 줄 소개', true],
  instructorCerts: ['자격 (한 줄에 하나)', true, 1000],
  instructorBody: ['강사의 말', true, 6000]
};
const MOMENT_TEXT: Record<string, [string, boolean?]> = {
  title: ['인생샷 제목', true],
  desc: ['인생샷 소개', true],
  originalTitle: ['원본 안내 제목'],
  originalDesc: ['원본 안내', true],
  premiumTitle: ['프리미엄 안내 제목'],
  premiumDesc: ['프리미엄 안내', true]
};
const TOUR_TEXT: Record<string, [string, boolean?, number?]> = { summary: ['투어 한 줄 요약', true, 300] };

const GO: Record<string, [string, string, string]> = {
  schedule: ['/admin/schedule', '예약 달력', '날짜와 쉬는 날은 “일정 · 쉬는 날”에서 바꿔요.'],
  badges: ['/admin/content#hero', '첫 화면 강조 글', '세 개가 한 묶음이라 “홈”의 첫 화면에서 함께 고쳐요.'],
  times: ['/admin/tour-times', '출발 시간', '출발 시간은 투어마다 “출발 시간”에서 정해요.'],
  photos: ['/admin/tours', '무료 사진 장수', '투어마다 “포함 사항”에 적은 무료 수중사진 장수에서 저절로 나와요. 그 투어를 열어 바꿔요.'],
  reviews: ['/admin/content#reviews', '손님 후기', '구글 지도에 손님이 쓴 후기라 여기서 고칠 수 없어요. 후기를 불러오지 못할 때 대신 보일 글만 적을 수 있어요.'],
  notices: ['/admin/tour-notices', '환불 · 안전 안내', '모든 투어에 함께 쓰는 글이라 한 곳에서 고쳐요. 고치면 모든 투어에서 바뀌어요.'],
  classes: ['/admin/tours/trial-fishing-4h', '낚시 배', '낚시 투어 네 개가 함께 쓰는 글이에요. 투어 상세 맨 아래에서 고쳐요.'],
  faq: ['/admin/faq', '자주 묻는 질문', '“손님 화면 › 자주 묻는 질문”에서 올린 답이에요.'],
  gallery: ['/admin/content#gallery', '갤러리', '사진을 더 넣거나 순서를 바꾸는 일은 “홈”의 갤러리에서 해요.']
};

const index = (s: string | undefined, max: number): number | null => (s && /^\d{1,3}$/.test(s) && Number(s) < max ? Number(s) : null);
const own = <T,>(o: Record<string, T>, k: string): T | undefined => (Object.hasOwn(o, k) ? o[k] : undefined);

export function screenField(id: string): ScreenField | null {
  const cut = id.indexOf(':');
  if (cut < 1) return null;
  const doc = id.slice(0, cut);
  const rest = id.slice(cut + 1);
  const path = rest.split('.');

  if (doc === 'go') {
    const post = /^(blog|notice)\/([\w-]{1,60})$/.exec(rest);
    if (post) return { kind: 'go', href: `/admin/${post[1]}/${post[2]}`, label: post[1] === 'blog' ? '투어 기록' : '공지', why: '글과 사진은 그 글을 열어서 고쳐요.' };
    const go = own(GO, rest);
    return go ? { kind: 'go', href: go[0], label: go[1], why: go[2] } : null;
  }

  if (doc.startsWith('tour/')) {
    const slug = doc.slice(5);
    if (!getTourCatalogEntry(slug)) return null;
    const key = `tour:${slug}`;
    if (rest.startsWith('#')) {
      const part = rest.slice(1);
      const label = own(TOUR_PARTS as Record<string, string>, part);
      return label ? { kind: 'part', slug, part: part as TourPart, label } : null;
    }
    if (path[0] === 'images') {
      const i = index(path[1], 40);
      return i === null || path.length !== 2 ? null : { kind: 'photo', key, path: ['images', i], label: i ? `투어 사진 ${i + 1}` : '투어 대표 사진', prefix: 'tour' };
    }
    const f = own(TOUR_TEXT, rest);
    return f ? text(key, [rest], f[0], f[1], f[2]) : null;
  }

  switch (doc) {
    case 'hero': {
      if (rest === 'mediaUrl') return { kind: 'photo', key: 'hero', path: ['mediaUrl'], label: '첫 화면 바다', prefix: 'hero', video: true, note: '지금은 거북이 영상이에요. 바꾸면 올린 사진이나 영상이 화면을 채워요.' };
      const f = own(HERO, rest);
      return f ? text('hero', [rest], f[0], f[1], 200, rest === 'eyebrow' ? GONE_NOTE : EMPTY_NOTE) : null;
    }
    case 'belt': {
      if (path.length !== 2 || path[0] !== 'images' || !ACTIVITIES.some((a) => a.id === path[1])) return null;
      return { kind: 'photo', key: 'home_tours', path, label: `${ACTIVITIES.find((a) => a.id === path[1])!.title} 사진`, prefix: 'home' };
    }
    case 'card': {
      if (rest === 'sectionTitle') return text(HOME_CONTENT_KEYS.tourCopy, path, '투어 구역 제목', true, 200, EMPTY_NOTE);
      if (rest === 'sectionIntro') return text(HOME_CONTENT_KEYS.tourCopy, path, '투어 구역 소개', true, 300, GONE_NOTE);
      const f = own(CARD, path[2] ?? '');
      if (path.length !== 3 || path[0] !== 'cards' || !f || !ACTIVITIES.some((a) => a.id === path[1])) return null;
      return text(HOME_CONTENT_KEYS.tourCopy, path, f[0], f[1], 300, EMPTY_NOTE);
    }
    case 'assure': {
      if (rest === 'sectionTitle') return text(HOME_CONTENT_KEYS.assurances, path, '안심 구역 제목', true, 200, EMPTY_NOTE);
      const i = index(path[1], 4);
      if (path.length !== 3 || path[0] !== 'items' || i === null || !['title', 'desc'].includes(path[2])) return null;
      return text(HOME_CONTENT_KEYS.assurances, ['items', i, path[2]], path[2] === 'title' ? '안심 제목' : '안심 설명', path[2] === 'desc', 300, EMPTY_NOTE);
    }
    case 'gallery': {
      const i = index(path[1], 200);
      if (path.length !== 3 || path[0] !== 'items' || i === null || path[2] !== 'image') return null;
      return { kind: 'photo', key: 'gallery', path: ['items', i, 'image'], label: `갤러리 사진 ${i + 1}`, prefix: 'gallery' };
    }
    case 'moments': {
      const moment = path[1];
      if (path[0] === 'photos') {
        if (path.length !== 3 || path[2] !== 'url' || !MOMENTS.some((m) => m.id === moment)) return null;
        return { kind: 'photo', key: HOME_MOMENTS_KEY, path, label: '인생샷', prefix: 'home', moment, note: '물색이 비슷한 사진이 바다와 잘 이어져요.' };
      }
      const f = own(MOMENT_TEXT, rest);
      return f ? text(HOME_MOMENTS_KEY, [rest], f[0], f[1], 300, EMPTY_NOTE) : null;
    }
    case 'about': {
      if (rest === 'heroImage' || rest === 'instructorPhoto') return { kind: 'photo', key: 'about', path: [rest], label: rest === 'heroImage' ? '소개 사진' : '강사 사진', prefix: 'about' };
      if (path[0] === 'strengths') {
        const i = index(path[1], 12);
        if (path.length !== 3 || i === null || !['title', 'desc'].includes(path[2])) return null;
        return text('about', ['strengths', i, path[2]], path[2] === 'title' ? '강점 제목' : '강점 설명', path[2] === 'desc', 600);
      }
      const f = own(ABOUT, rest);
      return f ? text('about', [rest], f[0], f[1], f[2]) : null;
    }
  }
  return null;
}

export function getAt(doc: unknown, path: Path): unknown {
  return path.reduce<unknown>((at, k) => (at && typeof at === 'object' ? (at as Record<string | number, unknown>)[k] : undefined), doc);
}

/** 한 칸만 바꾼 새 문서. 목록의 빈자리는 빈 항목({})으로 메운다(저장하면 null 이 되어 목록 전체를 못 읽는다). */
export function setAt<T>(doc: T, path: Path, value: unknown): T {
  if (!path.length) return value as T;
  const [k, ...rest] = path;
  if (typeof k === 'number') {
    const list = Array.isArray(doc) ? [...doc] : [];
    while (list.length < k) list.push({});
    list[k] = setAt(list[k], rest, value);
    return list as T;
  }
  const base = doc && typeof doc === 'object' && !Array.isArray(doc) ? (doc as Record<string, unknown>) : {};
  return { ...base, [k]: setAt(base[k], rest, value) } as T;
}
