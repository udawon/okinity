import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADMIN_MENU, menuAt } from './admin-menu';

describe('어드민 메뉴', () => {
  it('메뉴의 모든 화면이 실제로 있고, 예전 화면이 하나도 빠지지 않았다', () => {
    const hrefs = ADMIN_MENU.flatMap((g) => g.pages.map((p) => p.href));
    for (const h of hrefs) expect(existsSync(`src/app${h}/page.tsx`), h).toBe(true);
    for (const old of ['', '/reservations', '/board', '/schedule', '/tour-times', '/content', '/tours', '/tour-notices', '/blog', '/notice', '/about', '/geo'])
      expect(hrefs).toContain(`/admin${old}`);
  });
  it('편집 화면에서도 어느 칸인지 안다', () => {
    expect(menuAt('/admin/tours/kerama-dive').page.label).toBe('투어 상세');
    expect(menuAt('/admin/tour-times').page.label).toBe('출발 시간');
    expect(menuAt('/admin/geo/check').page.label).toBe('이달 물어보기');
    expect(menuAt('/admin/geo/3').group.label).toBe('마케팅');
    expect(menuAt('/admin/marketing/cards/c1brnwz7').page.label).toBe('카드뉴스');
    expect(menuAt('/admin/marketing').page.label).toBe('지금 할 일');
    expect(menuAt('/admin').group.label).toBe('오늘');
    expect(menuAt('/admin/faq/answer').page.label).toBe('자주 묻는 질문');
  });
});
