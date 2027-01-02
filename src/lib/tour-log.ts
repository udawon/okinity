import { z } from 'zod';
import { newBlogPost, koDateLabel, type BlogPost } from './blog';
import { getTourCatalogEntry } from './tour';

/**
 * 투어 기록 — 배에서 내려 폰으로 고른 것과 적은 말만으로 글을 짠다(순수 함수).
 * 고르지 않은 것은 문장을 만들지 않는다. 그래서 이 글에는 적지 않은 사실이 들어갈 수 없다.
 */
export const LOG_PLACES = ['푸른동굴', '마에다비치', '치비시', '케라마'] as const;
export const LOG_WAVES = ['잔잔했어요', '조금 있었어요', '높았어요'] as const;
export const LOG_SIGHTS = [5, 10, 15, 20, 30] as const;
export const LOG_MET = ['거북이', '니모', '열대어', '산호', '가오리'] as const;

const names = z.array(z.string().trim().min(1).max(30)).max(12);

export const TourLogSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slug: z.string().max(60),
  places: names,
  wave: z.enum(['', ...LOG_WAVES]),
  /** 시야(m) */
  sight: z.number().positive().max(80).nullable(),
  /** 수온(℃) */
  temp: z.number().min(10).max(40).nullable(),
  met: names,
  /** 하고 싶은 말 — 그대로 싣는다 */
  words: z.string().max(3000),
  photos: z
    .array(z.object({ url: z.string().min(1).max(500), poster: z.string().max(500).optional(), kind: z.enum(['image', 'video']) }))
    .max(40),
  /** 손님이 SNS에 써도 된다고 하셨는지 */
  snsOk: z.boolean().default(false)
});
export type TourLog = z.infer<typeof TourLogSchema>;

export function emptyLog(date: string, slug = ''): TourLog {
  return { date, slug, places: [], wave: '', sight: null, temp: null, met: [], words: '', photos: [], snsOk: false };
}

/** 받침 있는 글자로 끝나는지 — 조사(을/를, 와/과…)를 고른다. 한글이 아니면 받침 없음으로 본다. */
function closed(word: string): boolean {
  const code = word.trim().charCodeAt(word.trim().length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0;
}
const withAnd = (words: string[]) =>
  words.map((w, i) => (i < words.length - 1 ? `${w}${closed(w) ? '과' : '와'} ` : w)).join('');
const object = (w: string) => `${w}${closed(w) ? '을' : '를'}`;

/** 글 제목에 쓰는 투어 이름 — 장소는 따로 붙는다 */
const KIND: Record<string, string> = {
  'blue-cave-snorkeling': '스노클링',
  'blue-cave-dive': '체험다이빙',
  'kerama-dive': '체험다이빙',
  'fun-dive': '펀다이빙'
};

export function logTitle(log: TourLog): string {
  const entry = getTourCatalogEntry(log.slug);
  if (!entry) return log.places.length ? `${log.places.join('·')}에서` : '';
  const kind = KIND[log.slug];
  if (!kind) return entry.name;
  return log.places.length ? `${log.places.join('·')} ${kind}` : entry.name;
}

export function logText(log: TourLog): string {
  const entry = getTourCatalogEntry(log.slug);
  const first: string[] = [];
  const when = koDateLabel(log.date);
  // 투어 이름에 이미 들어 있는 곳은 되풀이하지 않는다("푸른동굴에서 푸른동굴 스노클링")
  const said = log.places.every((p) => entry?.name.includes(p));
  const where = log.places.length && !said ? `${withAnd(log.places)}에서 ` : '';
  if (entry) first.push(log.places.length ? `${when}, ${where}${object(entry.name)} 진행했어요.` : `${when} ${entry.name} 기록이에요.`);
  else first.push(where ? `${when}, ${where}투어를 진행했어요.` : `${when} 투어 기록이에요.`);

  const sea: string[] = [];
  if (log.wave) sea.push(`파도는 ${log.wave.replace(/어요$/, '고')}`);
  if (log.sight) sea.push(`시야는 ${log.sight}m쯤이었고`);
  if (log.temp) sea.push(`수온은 ${log.temp}도였고`);
  const seaLine = sea
    .join(', ')
    .replace(/했고$/, '했어요')
    .replace(/있었고$/, '있었어요')
    .replace(/높았고$/, '높았어요')
    .replace(/쯤이었고$/, '쯤이었어요')
    .replace(/도였고$/, '도였어요');
  if (seaLine) first.push(`${seaLine}.`);
  if (log.met.length) first.push(`이날 ${object(withAnd(log.met))} 만났어요.`);
  return [first.join(' '), log.words.trim()].filter(Boolean).join('\n\n');
}

/** 고른 것과 적은 말을 사람이 읽는 근거로 — AI 다듬기와 사실 검사의 기준이 된다. */
export function logSource(log: TourLog): string {
  return `${logTitle(log)}\n${logText(log)}`;
}

type Sent = { url: string; poster?: string };
/**
 * 고른 사진 가운데 다 올라간 것만, 고른 순서대로. sent 는 올리기가 끝난 사진을 따로 적어 둔 것 —
 * 마저 올라가기를 기다렸다 저장할 때 화면의 목록은 누르던 순간의 것이라 그것만 보면 사진이 빠진다.
 */
export function sentPhotos(shots: (Sent & { key: string; kind: 'image' | 'video' })[], sent: ReadonlyMap<string, Sent>): TourLog['photos'] {
  return shots.flatMap(({ key, kind, url, poster }) => {
    const done = url ? { url, poster } : sent.get(key);
    return done ? [{ url: done.url, ...(done.poster ? { poster: done.poster } : {}), kind }] : [];
  });
}

/** 확인을 마친 기록 → 블로그 글. 사진은 고른 순서대로, 첫 사진이 대표. */
export function logPost(id: string, log: TourLog, title: string, text: string, published: boolean): BlogPost {
  const cover = log.photos.find((p) => p.kind === 'image')?.url ?? log.photos.find((p) => p.poster)?.poster ?? '';
  return {
    ...newBlogPost(),
    id,
    title: title.trim(),
    date: log.date,
    tourSlug: log.slug,
    snsOk: log.snsOk,
    thumbnail: cover,
    published,
    blocks: [
      ...(text.trim() ? [{ type: 'text' as const, value: text.trim() }] : []),
      ...log.photos.map((p) =>
        p.kind === 'image'
          ? { type: 'image' as const, url: p.url, caption: '' }
          : { type: 'video' as const, url: p.url, poster: p.poster ?? '', caption: '' }
      )
    ]
  };
}
