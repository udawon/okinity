import { describe, expect, it } from 'vitest';
import { hoverDelay, SWITCH_MS } from './hover-menu';

describe('hoverDelay — 마우스를 올린 메뉴를 언제 펼칠지', () => {
  it('아무것도 안 펼쳐져 있으면 바로 펼친다', () => expect(hoverDelay(null, 'tours')).toBe(0));
  it('같은 묶음 안(투어끼리)은 바로 옮겨 간다', () => expect(hoverDelay('tours', 'tours')).toBe(0));
  it('펼친 투어로 내려가다 옆 메뉴를 스치면 바로 바꾸지 않고 잠깐 기다린다', () => {
    expect(hoverDelay('tours', 'more')).toBe(SWITCH_MS);
    expect(hoverDelay('tours', 'lang')).toBe(SWITCH_MS);
  });
  it('작은 칸에서 옮겨 갈 때는 기다리지 않는다(가로지를 일이 없다)', () => {
    expect(hoverDelay('more', 'tours')).toBe(0);
    expect(hoverDelay('lang', 'more')).toBe(0);
  });
});
