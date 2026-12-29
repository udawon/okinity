import type { Metadata, Viewport } from 'next';
import '../globals.css';
import './admin.css';

export const metadata: Metadata = {
  title: 'OKINITY 어드민',
  robots: { index: false, follow: false } // 어드민은 검색 비색인
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#5e93c4' };

const PRELOAD_FONTS = ['title-700', 'paperlogy-500', 'paperlogy-800'].map((n) => `/fonts/${n}.woff2`);

// /admin 은 [locale] 밖의 독립 루트 레이아웃 (다국어 미적용).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-dvh font-sans antialiased">
        {PRELOAD_FONTS.map((href) => (
          <link key={href} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={href} />
        ))}
        {children}
      </body>
    </html>
  );
}
