/**
 * 홈 첫 화면 바로 아래 "인생샷" 구역의 손님 사진 — 모두 블로그에 이미 올라간 오키니티 투어 사진(포뇨강사 촬영).
 * 파일은 public/moments (큰 것 / -s 작은 것). 사진을 바꾸려면 같은 이름으로 두 장을 갈아 넣으면 된다.
 */
export type Moment = {
  id: string;
  w: number;
  h: number;
  sw: number;
  tour: string;
  /** 휴대폰에서만 쓰는 사진(효과를 미리 구워 둔 것) */
  phone?: string;
};

/** 크게 보이는 두 장 */
export const LEAD: Moment[] = [
  { id: 'turtle-below', w: 1125, h: 2000, sw: 675, tour: 'kerama-dive' }, // 치비시 체험다이빙 2026-05-30
  { id: 'fish-around', w: 1280, h: 720, sw: 900, tour: 'blue-cave-snorkeling' } // 푸른동굴 스노클링 2026-08-04
];

/** 세로로 나란히(휴대폰은 옆으로 넘겨 보기) — SNS에 그대로 올리는 비율 */
export const STORIES: Moment[] = [
  { id: 'cave-glow', w: 1080, h: 1656, sw: 600, tour: 'blue-cave-snorkeling' }, // 푸른동굴 스노클링 2026-08
  { id: 'white-sand', w: 1080, h: 1920, sw: 600, tour: 'fun-dive' }, // 케라마 펀다이빙 2026-06-19
  { id: 'pair', w: 1600, h: 1200, sw: 900, tour: 'blue-cave-dive' }, // 마에다비치 2026-09-17
  { id: 'fish-swirl', w: 1080, h: 1283, sw: 600, tour: 'blue-cave-snorkeling' } // 푸른동굴 스노클링 2026-08-04
];

/** 화면 끝에서 끝까지 한 장 */
export const FINALE: Moment = { id: 'cave-two', w: 2000, h: 1030, sw: 1000, tour: 'blue-cave-dive', phone: 'cave-two-phone' }; // 푸른동굴 2026-09-01, 물색을 바다에 맞춤

export const MOMENTS: Moment[] = [...LEAD, ...STORIES, FINALE];
