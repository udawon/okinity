/**
 * 하나로 이어지는 바다 — 스크롤 위치를 "바닷속 어디에서 어디를 보고 있는가"로 바꾸는 순수 계산.
 * 장면을 갈아 끼우지 않는다. 카메라 하나가 수면 아래에서 바닥까지 가라앉을 뿐이다.
 * 화면 그리기(components/sea)와 분리해 끊김·역행이 없는지 시험으로 지킨다.
 */
export type SeaPose = {
  /** 물 색을 정하는 깊이 0(수면) ~ 1(바닥) */
  depth: number;
  /** 카메라에서 수면까지의 거리 */
  height: number;
  /** 올려다보는 각도(라디안). π/2 = 똑바로 위 */
  pitch: number;
};

export type WaterZone = 'top' | 'shallow' | 'reef' | 'blue' | 'deep' | 'bottom';

const UP = Math.PI / 2;
/** 처음 보이는 수면이 화면에 꼭 차는 거리(시야각 60도) */
const SURFACE = 1.7320508;
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

export function seaPose(p: {
  y: number;
  vh: number;
  /** 바닥(깊이 1)에 닿는 스크롤 위치(px) */
  floorTop: number;
  /** 홈만 수면에서 시작한다. 나머지 화면은 잔잔한 물속에서 시작한다. */
  home: boolean;
  calm?: boolean;
}): SeaPose {
  const vh = Math.max(1, p.vh);
  const run = clamp(p.y / Math.max(vh * 0.5, p.floorTop));
  const depth = p.home ? run : 0.3 + run * 0.32;
  const screens = p.home ? Math.min(4, Math.max(0, p.y) / vh) : 3;
  // 처음 한 화면 반 동안 고개를 수면에서 앞쪽으로 내리고, 그 뒤로는 천천히 더 내려다본다
  const tilt = p.home && !p.calm ? 1 - Math.pow(1 - clamp(screens / 1.5), 2.2) : 1;
  const down = p.calm ? 0 : 0.34 * clamp((depth - 0.3) / 0.7);
  return { depth, height: SURFACE + screens * 1.05 + depth * 9, pitch: UP - (UP - 0.4) * tilt - down };
}

/** 바닥 사진의 지평선 높이(-1 화면 아래 끝 ~ 1 위 끝). top = 바닥 구역의 화면 기준 위치(px), 없으면 null. */
export function floorHorizon(top: number | null, vh: number): number {
  if (top === null) return -2;
  return -1.2 + clamp((vh * 0.96 - top) / (vh * 0.96)) * 1.16;
}

export function waterZone(depth: number): WaterZone {
  if (depth < 0.06) return 'top';
  if (depth < 0.24) return 'shallow';
  if (depth < 0.42) return 'reef';
  if (depth < 0.6) return 'blue';
  if (depth < 0.93) return 'deep';
  return 'bottom';
}

/** 위쪽 띠를 숨길지 — 바다만 보이는 구간을 내려가는 동안만 숨긴다. */
export function barHidden(s: {
  overSea: boolean;
  scrollingUp: boolean;
  y: number;
  menuOpen: boolean;
  focusInside: boolean;
}): boolean {
  return s.overSea && !s.scrollingUp && s.y > 80 && !s.menuOpen && !s.focusInside;
}

/**
 * 휴대폰용 바다: 미리 그려 둔 깊이별 그림(public/sea/depth/depth-0..11.webp) 중 몇 번째인지(소수면 두 장 사이).
 * 0~4 는 홈에서 고개를 내리는 동안(화면 0.3~1.5장), 4~11 은 깊이. 그림을 다시 구울 때도 이 자리를 쓴다.
 */
export const BAKED_SCREENS = [0.3, 0.6, 0.9, 1.2, 1.5];
export const BAKED_DEPTHS = [0.107, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1];
export const BAKED_COUNT = BAKED_SCREENS.length + BAKED_DEPTHS.length - 1;

function place(stops: number[], v: number): number {
  if (v <= stops[0]) return 0;
  for (let i = 1; i < stops.length; i++) if (v <= stops[i]) return i - 1 + (v - stops[i - 1]) / (stops[i] - stops[i - 1]);
  return stops.length - 1;
}

export function bakedStop(p: { depth: number; screens: number; home: boolean }): number {
  const deep = BAKED_SCREENS.length - 1 + place(BAKED_DEPTHS, p.depth);
  return p.home && p.screens < 1.5 ? Math.min(deep, place(BAKED_SCREENS, p.screens)) : deep;
}
