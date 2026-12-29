/**
 * 헤더 내비게이션 단일 출처 — PC·휴대폰이 같은 띠(SiteNav)를 쓴다.
 * 라벨은 next-intl `nav` 네임스페이스 키로 참조(messages/{ko,en,ja}.json).
 *
 * 하위 투어 상세 페이지는 아직 없으므로 leaf.href 는 임시로 '/contact'(예약 문의).
 * 투어 상세 라우트가 생기면 여기 href 만 교체하면 된다.
 */

export type NavLeaf = {
  /** nav 하위 번역 키 (예: 'tours.diving.cave') */
  tKey: string;
  href: string;
};

export type NavItem = {
  /** nav 번역 키 (예: 'diving') */
  key: string;
  href: string;
  /** 드롭다운 "전체 보기" 대상(카테고리 허브 페이지). 없으면 미표시 */
  hub?: string;
  children?: NavLeaf[];
  /** 한국어 전용 콘텐츠(블로그·공지) — EN/JA 메뉴에서 숨긴다. */
  koOnly?: boolean;
};

/** 로케일별 표시 메뉴 — 한국어 전용 항목(koOnly)은 ko에서만 노출. */
export function navForLocale(locale: string): NavItem[] {
  return locale === 'ko' ? NAV : NAV.filter((item) => !item.koOnly);
}

/** PC 메뉴 띠 — 앞에는 투어 종류, 구분선 뒤 "오키니티 소식"에는 나머지(소개·공지·블로그). */
export function barForLocale(locale: string, hasFaq = false): { tours: NavItem[]; more: NavItem[] } {
  // 올린 답이 하나도 없으면 "자주 묻는 질문"은 메뉴에 없다(빈 화면으로 보내지 않는다)
  const items = navForLocale(locale).filter((i) => i.key !== 'faq' || hasFaq);
  return { tours: items.filter((i) => i.children), more: items.filter((i) => !i.children) };
}

export const NAV: NavItem[] = [
  { key: 'about', href: '/about' },
  {
    // 스노클링은 현재 단일 투어지만, 향후 상품 추가 예정이라 드롭다운 구조를 유지한다.
    key: 'snorkeling',
    href: '/tours/blue-cave-snorkeling',
    children: [{ tKey: 'tours.snorkeling.cave', href: '/tours/blue-cave-snorkeling' }]
  },
  {
    key: 'diving',
    href: '/tours/blue-cave-dive',
    children: [
      { tKey: 'tours.diving.cave', href: '/tours/blue-cave-dive' },
      { tKey: 'tours.diving.kerama', href: '/tours/kerama-dive' },
      { tKey: 'tours.diving.fun', href: '/tours/fun-dive' }
    ]
  },
  {
    key: 'padi',
    href: '/tours/ow-course',
    children: [
      { tKey: 'tours.padi.ow', href: '/tours/ow-course' },
      { tKey: 'tours.padi.aow', href: '/tours/aow-course' },
      { tKey: 'tours.padi.owaow', href: '/tours/owaow-course' },
      { tKey: 'tours.padi.specialty', href: '/tours/specialty-course' }
    ]
  },
  {
    key: 'fishing',
    href: '/tours/trial-fishing-4h',
    children: [
      { tKey: 'tours.fishing.trial4', href: '/tours/trial-fishing-4h' },
      { tKey: 'tours.fishing.five6', href: '/tours/fishing-5species-6h' },
      { tKey: 'tours.fishing.overnight', href: '/tours/overnight-fishing' },
      { tKey: 'tours.fishing.biggame8', href: '/tours/biggame-trolling-8h' }
    ]
  },
  {
    key: 'yacht',
    href: '/tours/luxury-yacht-cruise',
    children: [
      { tKey: 'tours.yacht.luxury', href: '/tours/luxury-yacht-cruise' },
      { tKey: 'tours.yacht.middle', href: '/tours/middle-yacht-cruise' }
    ]
  },
  { key: 'notice', href: '/notice', koOnly: true },
  { key: 'blog', href: '/blog', koOnly: true },
  { key: 'faq', href: '/faq', koOnly: true }
];
