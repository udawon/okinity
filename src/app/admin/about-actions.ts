'use server';

import { refresh, requireAdmin } from '@/lib/admin-guard';
import { CONTENT_KEYS, isContentLocale } from '@/lib/site-content';
import { AboutContentSchema, type AboutContent } from '@/lib/about';
import { saveLocalizedContent } from '@/lib/content-sync-server';
import type { SyncOutcome } from '@/lib/content-sync';

export type AboutActionState = { ok?: boolean; error?: string; sync?: SyncOutcome };

/** 소개(About) 콘텐츠 저장(언어별 키 upsert). */
export async function saveAbout(
  input: AboutContent,
  lang: string = 'ko'
): Promise<AboutActionState> {
  await requireAdmin();
  if (!isContentLocale(lang)) return { error: '지원하지 않는 언어입니다.' };
  const parsed = AboutContentSchema.safeParse(input);
  if (!parsed.success) return { error: '입력 형식이 올바르지 않습니다.' };
  try {
    // 한국어 저장 → EN/JA 자동 번역, EN/JA 저장 → 사람이 고친 번역으로 기록
    const sync = await saveLocalizedContent({ kind: 'about', key: CONTENT_KEYS.about }, lang, parsed.data);
    refresh('/', 'layout'); // /about 무효화
    return { ok: true, sync };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '저장 실패' };
  }
}
