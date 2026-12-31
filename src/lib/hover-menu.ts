/** PC 메뉴 띠에서 펼쳐지는 것: 투어 전체 판 · 오키니티 소식 · 언어 */
export type BarMenu = 'tours' | 'more' | 'lang';

/** 펼친 판으로 내려가는 길에 옆 메뉴를 스쳤을 때 기다리는 시간 */
export const SWITCH_MS = 160;
/** 메뉴 밖으로 나갔을 때 닫기까지 — 손이 살짝 미끄러져도 닫히지 않게 */
export const CLOSE_MS = 260;

/**
 * 마우스를 올린 메뉴를 펼치기까지 기다릴 시간.
 * 투어 판은 화면 폭만큼 넓어서, 띠에서 판으로 비스듬히 내려가면 옆 메뉴를 스친다 — 그때만 기다린다.
 */
export function hoverDelay(open: BarMenu | null, next: BarMenu): number {
  return open === 'tours' && next !== 'tours' ? SWITCH_MS : 0;
}
