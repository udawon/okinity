/**
 * 홈 첫 화면 바로 아래에 크게 보이는 손님 사진 — 모두 블로그에 이미 올라간 오키니티 투어 사진.
 * 파일은 public/moments (큰 것 / -s 작은 것). 사진을 바꾸려면 같은 이름으로 두 장을 갈아 넣으면 된다.
 */
export type Moment = { id: string; w: number; h: number; sw: number; tour: string };

export const MOMENTS: Moment[] = [
  { id: 'turtle-below', w: 1125, h: 2000, sw: 675, tour: 'kerama-dive' }, // 치비시 체험다이빙 2026-05-30
  { id: 'fish-around', w: 1280, h: 720, sw: 900, tour: 'blue-cave-snorkeling' }, // 푸른동굴 스노클링 2026-08-04
  { id: 'pair', w: 1600, h: 1200, sw: 900, tour: 'blue-cave-dive' }, // 마에다비치 2026-09-17
  { id: 'sunrays', w: 1600, h: 900, sw: 900, tour: 'fun-dive' }, // 케라마 펀다이빙 2026-11-16
  { id: 'cave-two', w: 1600, h: 900, sw: 900, tour: 'blue-cave-dive' } // 푸른동굴 2026-11
];
