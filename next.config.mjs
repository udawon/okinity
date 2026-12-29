import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // 외부 이미지 호스트를 쓰면 여기에 추가 (예: 인스타 CDN, 스토리지)
    remotePatterns: [],
    minimumCacheTTL: 2678400 // 한 번 줄인 사진은 31일 다시 쓴다(올린 사진은 이름이 바뀌지 않는 한 그대로다)
  },
  experimental: {
    // 미디어 파일 본문은 더 이상 Server Action 으로 전송되지 않는다(브라우저 → Supabase 직행,
    // lib/upload-client). Vercel 서버리스 함수의 요청 본문 한도(4.5MB)가 bodySizeLimit 보다
    // 우선하므로, 예전 방식으로는 영상 업로드가 애초에 불가능했다.
    // 지금 Server Action 이 나르는 것은 글 본문·블록 URL 같은 JSON 뿐이라 2MB면 충분하다.
    serverActions: { bodySizeLimit: '2mb' }
  },
  // 보안 응답 헤더 — 모든 경로에 적용.
  async headers() {
    const isDev = process.env.NODE_ENV !== 'production';
    // CSP — 실제 사용 origin에 맞춤:
    //  · 이미지/비디오: 로컬(self) + data:/blob: + Supabase Storage 공개 URL
    //    + 구글 후기 작성자 프로필 사진(lh3 등 *.googleusercontent.com)
    //  · 스타일: 인라인 다수(framer-motion style=, style={}) → 'unsafe-inline'
    //  · 스크립트: Next 부트스트랩 인라인 → 'unsafe-inline' (dev는 HMR용 eval 추가)
    //  · connect: Supabase + (dev) HMR 웹소켓
    // 참고: script 'unsafe-inline' 제거(nonce 기반 strict-CSP)는 미들웨어 nonce 주입이 필요한 후속 강화 과제.
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co https://*.googleusercontent.com",
      "font-src 'self' data:",
      "media-src 'self' blob: https://*.supabase.co",
      `connect-src 'self' https://*.supabase.co${isDev ? ' ws: http://localhost:*' : ''}`,
      // 어드민 "눌러서 고치기"가 우리 손님 화면을 안에 띄운다 — 다른 사이트에서는 여전히 띄울 수 없다
      "frame-ancestors 'self'",
      "frame-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      ...(isDev ? [] : ['upgrade-insecure-requests'])
    ].join('; ');
    const securityHeaders = [
      { key: 'Content-Security-Policy', value: csp },
      // HTTPS 강제(2년 + 서브도메인 + preload). HTTP/localhost에서는 브라우저가 무시.
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
      // MIME 스니핑 차단.
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      // 클릭재킹 방지(동일 출처 외 iframe 임베드 금지). CSP frame-ancestors의 폴백.
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      // 외부 이동 시 경로·쿼리 미유출(동일 출처에만 전체 URL).
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      // 민감 권한 전면 차단(사용 안 함).
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' }
    ];
    // 바다 재료·글꼴 — 내용이 바뀌면 파일 이름을 바꾼다. 다시 온 손님은 내려받지 않는다.
    const longCache = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];
    return [
      { source: '/:path*', headers: securityHeaders },
      ...(isDev
        ? []
        : [
            { source: '/fonts/:path*', headers: longCache },
            { source: '/sea/:path*', headers: longCache }
          ])
    ];
  }
};

export default withNextIntl(nextConfig);
