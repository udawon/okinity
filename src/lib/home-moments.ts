import { z } from 'zod';

/**
 * 홈 "인생샷" 구역의 어드민 저장본 — site_content 'home_moments'. 비어 있으면 사이트에 들어 있는 사진·글을 쓴다.
 * 사진은 언어 공통(한국어 저장본), 글은 언어별 저장본(lib/home-content homeTextDoc 과 같은 규칙).
 */
export const HOME_MOMENTS_KEY = 'home_moments';

const line = z.string().default('').catch('');

export const HomeMomentsSchema = z.object({
  title: line,
  desc: line,
  originalTitle: line,
  originalDesc: line,
  premiumTitle: line,
  premiumDesc: line,
  /** 자리 이름(turtle-below …) → 바꾼 사진과 그 사진의 투어. 빈 값이면 처음 사진·투어 */
  photos: z.record(z.string(), z.object({ url: line, tour: line })).default({}).catch({})
});
export type HomeMoments = z.infer<typeof HomeMomentsSchema>;

export function parseHomeMoments(raw: unknown): HomeMoments {
  const p = HomeMomentsSchema.safeParse(raw ?? {});
  return p.success ? p.data : HomeMomentsSchema.parse({});
}
