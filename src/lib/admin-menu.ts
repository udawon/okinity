/** 어드민 메뉴 — 위쪽 띠의 다섯 칸과, 칸마다의 화면들. 예전 주소는 모두 그대로다. */
export type MenuPage = { href: string; label: string };
export type MenuGroup = { label: string; short?: string; pages: MenuPage[] };

export const ADMIN_MENU: MenuGroup[] = [
  { label: '오늘', pages: [{ href: '/admin', label: '오늘' }] },
  {
    label: '예약',
    pages: [
      { href: '/admin/reservations', label: '예약 목록' },
      { href: '/admin/board', label: '달력' },
      { href: '/admin/schedule', label: '일정 · 쉬는 날' },
      { href: '/admin/tour-times', label: '출발 시간' }
    ]
  },
  {
    label: '기록',
    pages: [
      { href: '/admin/log', label: '투어 기록 남기기' },
      { href: '/admin/blog', label: '올린 글' },
      { href: '/admin/notice', label: '공지' }
    ]
  },
  {
    label: '손님 화면',
    short: '화면',
    pages: [
      { href: '/admin/screen', label: '눌러서 고치기' },
      { href: '/admin/content', label: '홈' },
      { href: '/admin/tours', label: '투어 상세' },
      { href: '/admin/faq', label: '자주 묻는 질문' },
      { href: '/admin/tour-notices', label: '환불 · 안전' },
      { href: '/admin/about', label: '소개' }
    ]
  },
  {
    label: '마케팅',
    pages: [
      { href: '/admin/marketing', label: '지금 할 일' },
      { href: '/admin/marketing/search', label: '구글 검색' },
      { href: '/admin/geo', label: 'AI가 못 찾은 질문' },
      { href: '/admin/geo/check', label: '이달 물어보기' },
      { href: '/admin/geo/traffic', label: 'AI에서 온 손님' },
      { href: '/admin/marketing/cards', label: '카드뉴스' },
      { href: '/admin/marketing/events', label: '행사 · 할인' }
    ]
  }
];

/** 지금 화면이 속한 칸과 화면 — 가장 길게 맞는 주소를 고른다(/admin/geo/check 는 /admin/geo 가 아니다). */
export function menuAt(pathname: string): { group: MenuGroup; page: MenuPage } {
  let best = { group: ADMIN_MENU[0], page: ADMIN_MENU[0].pages[0] };
  for (const group of ADMIN_MENU)
    for (const page of group.pages) {
      const on = pathname === page.href || (page.href !== '/admin' && pathname.startsWith(`${page.href}/`));
      if (on && page.href.length > best.page.href.length) best = { group, page };
    }
  return best;
}
