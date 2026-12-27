import { describe, expect, it } from 'vitest';
import { BAKED_COUNT, bakedStop, barHidden, floorHorizon, seaPose, waterZone } from './sea-depth';

describe('seaPose — 스크롤 위치를 바닷속 자리로', () => {
  const at = (y: number) => seaPose({ y, vh: 800, floorTop: 8000, home: true });

  it('맨 위는 수면 바로 아래에서 위를 올려다본다', () => {
    const p = at(0);
    expect(p.depth).toBe(0);
    expect(p.pitch).toBeCloseTo(Math.PI / 2, 3);
  });

  it('내려갈수록 끊김 없이 깊어지기만 한다(다시 밝아지지 않는다)', () => {
    let prev = at(0);
    for (let y = 40; y <= 9000; y += 40) {
      const p = at(y);
      expect(p.depth).toBeGreaterThanOrEqual(prev.depth);
      expect(p.height).toBeGreaterThanOrEqual(prev.height);
      expect(p.pitch).toBeLessThanOrEqual(prev.pitch);
      // 한 번에 튀지 않는다 — 장면이 갈아 끼워지는 느낌 금지
      expect(prev.pitch - p.pitch).toBeLessThan(0.12);
      expect(p.depth - prev.depth).toBeLessThan(0.02);
      prev = p;
    }
    expect(prev.depth).toBe(1);
  });

  it('다른 화면은 수면이 아니라 물속에서 시작한다', () => {
    const p = seaPose({ y: 0, vh: 800, floorTop: 4000, home: false });
    expect(p.depth).toBeGreaterThan(0.2);
    expect(p.pitch).toBeLessThan(0.6);
  });

  it('짧은 화면(스크롤 없음)에서도 숫자가 깨지지 않는다', () => {
    const p = seaPose({ y: 0, vh: 800, floorTop: 0, home: true });
    expect(Object.values(p).every(Number.isFinite)).toBe(true);
  });

  it('움직임 줄이기에서는 고개를 돌리지 않는다', () => {
    const a = seaPose({ y: 0, vh: 800, floorTop: 8000, home: true, calm: true });
    const b = seaPose({ y: 1600, vh: 800, floorTop: 8000, home: true, calm: true });
    expect(a.pitch).toBe(b.pitch);
    expect(b.depth).toBeGreaterThan(a.depth);
  });
});

describe('floorHorizon — 바닥은 마지막 구역이 올라올 때만 보인다', () => {
  it('멀리 있으면 화면 아래에 숨어 있고, 다 올라오면 멈춘다', () => {
    expect(floorHorizon(2000, 800)).toBeLessThan(-1.1);
    expect(floorHorizon(0, 800)).toBeCloseTo(floorHorizon(-900, 800));
    expect(floorHorizon(0, 800)).toBeGreaterThan(-0.2);
  });
  it('바닥 구역이 없으면 보이지 않는다', () => {
    expect(floorHorizon(null, 800)).toBeLessThan(-1.1);
  });
});

describe('waterZone', () => {
  it('깊이 순서대로 구역이 바뀐다', () => {
    expect([0, 0.15, 0.35, 0.5, 0.75, 1].map(waterZone)).toEqual(['top', 'shallow', 'reef', 'blue', 'deep', 'bottom']);
  });
});

describe('barHidden — 바다만 보이는 곳에서 위쪽 띠 숨기기', () => {
  const base = { overSea: true, scrollingUp: false, y: 2000, menuOpen: false, focusInside: false };
  it('바다만 보이고 내려가는 중이면 숨는다', () => expect(barHidden(base)).toBe(true));
  it('위로 올리면 나온다', () => expect(barHidden({ ...base, scrollingUp: true })).toBe(false));
  it('읽고 누르는 구역에서는 나온다', () => expect(barHidden({ ...base, overSea: false })).toBe(false));
  it('맨 위에서는 나온다', () => expect(barHidden({ ...base, y: 0 })).toBe(false));
  it('메뉴를 열었거나 키보드로 들어와 있으면 숨지 않는다', () => {
    expect(barHidden({ ...base, menuOpen: true })).toBe(false);
    expect(barHidden({ ...base, focusInside: true })).toBe(false);
  });
});

describe('bakedStop — 휴대폰용 미리 그린 바다의 자리', () => {
  const at = (y: number, long = 14) => bakedStop({ depth: Math.min(1, y / long), screens: y, home: true });

  it('첫 화면에서 0, 바닥에서 마지막 그림이다', () => {
    expect(at(0)).toBe(0);
    expect(at(14)).toBe(BAKED_COUNT - 1);
  });

  it('내려가는 동안 거꾸로 가거나 두 장 넘게 건너뛰지 않는다(짧은 화면·긴 화면 모두)', () => {
    for (const long of [6, 14, 30]) {
      let last = 0;
      for (let y = 0; y <= long; y += 0.02) {
        const now = at(y, long);
        expect(now).toBeGreaterThanOrEqual(last - 1e-9);
        expect(now - last).toBeLessThan(2);
        last = now;
      }
    }
  });

  it('홈이 아닌 화면은 고개를 든 그림을 쓰지 않는다', () => {
    expect(bakedStop({ depth: 0.3, screens: 0, home: false })).toBe(6);
  });
});
