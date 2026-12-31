/**
 * 디자인 토큰 — 시각 스타일의 단일 출처(Single Source of Truth).
 * 테마: "Siyam-inspired" — 밝은 트로피컬 리조트 톤. 모래빛 배경 + 오션 틸,
 *   둥근 모서리·부드러운 그림자, 세리프 제목 + 산세리프 본문, 사진 중심.
 *   (Sun Siyam의 디자인 언어를 참고한 원본 구현 — 자산 복제 아님)
 *
 * "디자인을 config로 교체"한다는 요구는 이 파일 수정으로 충족된다. tailwind.config.ts가 import.
 * 색 토큰 변경 시 명암 대비(WCAG AA: 본문 4.5:1)를 확인할 것.
 */
export const design = {
  colors: {
    // 아래 brand~panel 은 이제 어드민만 쓴다(2026-12 새 어드민). 햇빛 아래서도 읽히게 진하게 —
    // 흰 갑판 위에서 ink 17:1, muted 8:1, brand 7:1.
    brand: {
      DEFAULT: '#0a5a9c',
      dark: '#07406f',
      light: '#dcebf6',
      contrast: '#ffffff'
    },
    // 따뜻한 모래/골드 보조 강조 (희소하게)
    accent: {
      DEFAULT: '#cf9a55',
      dark: '#9a6f33',
      light: '#e6f1fb'
    },
    ink: '#06182b', // 본문/제목
    muted: '#3d5265', // 보조 텍스트
    line: '#c5d3de', // 갑판 이음매
    surface: '#ffffff', // 쓰는 자리
    bg: '#f0f6fa', // 갑판
    panel: '#e1ecf4',
    // 손님 화면 "다이빙 장비" 색(2026-12). 위의 색은 어드민 것이다.
    // 검은 고무 판 위에서 fog 는 9:1, fin(노랑) 위 검은 글씨는 14:1 — 본문 대비 기준(4.5:1)을 넘긴다.
    gear: {
      rub: '#06182b', // 장비 고무 — 판 바탕
      rub2: '#0d2540', // 판 안쪽 칸
      key: '#1a3a5c', // 누르는 자리(버튼·날짜 칸)
      fin: '#ffdf1b', // 단 하나의 강조색 — 고르고 누르는 것에만
      fog: '#bcd0e0' // 보조 글씨
    }
  },
  // 둥근 모서리 (리조트 톤). 버튼은 알약형.
  radius: {
    card: '1rem',
    button: '9999px'
  },
  // 부드러운 그림자 (카드 부양감)
  shadow: {
    card: '0 1px 3px rgba(43,42,38,0.05), 0 12px 32px rgba(43,42,38,0.08)',
    hover: '0 8px 20px rgba(43,42,38,0.10), 0 24px 56px rgba(15,154,163,0.16)'
  },
  container: {
    max: '78rem' // 1248px
  }
} as const;

export type Design = typeof design;
