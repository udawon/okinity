'use server';

import { requireAdmin } from '@/lib/admin-guard';
import { AboutContentSchema, parseAbout, resolveAbout } from '@/lib/about';
import { getGallery } from '@/lib/content';
import type { SyncOutcome } from '@/lib/content-sync';
import { getAt, screenField, setAt, type Path } from '@/lib/screen-fields';
import { CONTENT_KEYS, readForEdit, type Json } from '@/lib/site-content';
import { TourDetailSchema, getTourCatalogEntry, resolveTourDetail, tourImages, type TourDetail } from '@/lib/tour';
import { saveAbout } from './about-actions';
import { saveContent } from './content-actions';
import { saveTour } from './tour-actions';

/**
 * 눌러서 고치기 — 누른 칸 하나만 읽고 하나만 저장한다. 칸은 lib/screen-fields 에 적힌 것뿐이고,
 * 저장은 기존 양식과 같은 길(검증·대표 사진 맞추기·EN/JA 자동 번역)을 지난다.
 */
export type OpenedField = { value?: string; tour?: string; detail?: TourDetail; error?: string };

/** 읽을 수 없는 저장본은 빈 값으로 보인다 — 그 위에 한 칸을 저장하면 나머지 글이 사라지므로 멈춘다 */
const UNREADABLE = '저장된 글의 모양이 달라 여기서는 고칠 수 없어요. 고치지 않고 그대로 두었어요.';

function tourFor(slug: string, raw: Json | null): TourDetail {
  if (raw && !TourDetailSchema.safeParse(raw).success) throw new Error(UNREADABLE);
  return resolveTourDetail(slug, raw);
}

/** 저장본(없으면 지금 손님에게 보이는 기본값)을 그 화면의 모양으로 */
async function docFor(key: string): Promise<Json> {
  const raw = await readForEdit(key);
  if (key.startsWith('tour:')) {
    const detail = tourFor(key.slice(5), raw);
    return { ...detail, images: tourImages(detail) };
  }
  if (key === CONTENT_KEYS.about) {
    if (raw && !AboutContentSchema.partial().safeParse(raw).success) throw new Error(UNREADABLE);
    return resolveAbout(parseAbout(raw));
  }
  if (key === CONTENT_KEYS.gallery && !Array.isArray(raw?.items)) return { ...raw, items: getGallery() };
  return raw ?? {};
}

/** 화면은 사진 없는 갤러리 항목을 건너뛴다 — 화면의 n번째를 저장본의 자리로 */
function realPath(key: string, doc: Json, path: Path): Path {
  if (key !== CONTENT_KEYS.gallery) return path;
  const shown = (doc.items as { image?: string }[]).flatMap((it, i) => (it?.image?.trim() ? [i] : []));
  return ['items', shown[path[1] as number] ?? -1, ...path.slice(2)];
}

export async function openField(id: string): Promise<OpenedField> {
  await requireAdmin();
  const f = screenField(id);
  if (!f || f.kind === 'go') return { error: '여기서는 고칠 수 없는 곳이에요.' };
  try {
    if (f.kind === 'part') return { detail: tourFor(f.slug, await readForEdit(CONTENT_KEYS.tour(f.slug))) };
    const doc = await docFor(f.key);
    const at = getAt(doc, realPath(f.key, doc, f.path));
    const tour = f.kind === 'photo' && f.moment ? getAt(doc, ['photos', f.moment, 'tour']) : undefined;
    return { value: typeof at === 'string' ? at : '', tour: typeof tour === 'string' ? tour : '' };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '읽지 못했어요.' };
  }
}

export async function saveField(id: string, value: string, tour?: string): Promise<{ ok?: boolean; error?: string; sync?: SyncOutcome }> {
  await requireAdmin();
  const f = screenField(id);
  if (!f || (f.kind !== 'text' && f.kind !== 'photo')) return { error: '여기서는 고칠 수 없는 곳이에요.' };
  const next = String(value).replace(/\r\n?/g, '\n').trim();
  if (f.kind === 'text' && next.length > f.max) return { error: `${f.max}자까지 적을 수 있어요. 지금은 ${next.length}자예요.` };
  if (f.kind === 'photo' && next && !/^(https:\/\/|\/)[^\s"'<>]+$/.test(next)) return { error: '사진 주소가 올바르지 않아요.' };
  if (tour && !getTourCatalogEntry(tour)) return { error: '투어를 다시 골라 주세요.' };
  try {
    const doc = await docFor(f.key);
    const path = realPath(f.key, doc, f.path);
    if (path.includes(-1)) return { error: '그 사이 갤러리가 바뀌었어요. 화면을 새로 열어 주세요.' };
    // 갤러리·투어 사진은 빈자리로 저장하지 않는다(빼는 일은 순서까지 보이는 양식에서)
    if (f.kind === 'photo' && !next && (f.key === CONTENT_KEYS.gallery || f.key.startsWith('tour:'))) return { error: '사진을 골라 주세요.' };
    let edited = setAt(doc, path, next);
    if (f.kind === 'photo' && f.moment) edited = setAt(edited, ['photos', f.moment, 'tour'], tour ?? '');
    if (f.key.startsWith('tour:')) return await saveTour(f.key.slice(5), edited as TourDetail);
    if (f.key === CONTENT_KEYS.about) return await saveAbout(edited as Parameters<typeof saveAbout>[0]);
    return await saveContent(f.key, edited);
  } catch (e) {
    return { error: e instanceof Error ? e.message : '저장하지 못했어요.' };
  }
}
