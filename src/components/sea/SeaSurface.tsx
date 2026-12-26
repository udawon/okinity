'use client';

import { useEffect } from 'react';
import { setSurfaceMedia, type SurfaceMedia } from './surface-store';

/** 홈에서만 놓는다 — 어드민이 올린 첫 화면 바탕을 바다에 알려 준다(없으면 기본 수면 영상). */
export default function SeaSurface({ media }: { media: SurfaceMedia }) {
  const url = media?.url;
  const type = media?.type;
  useEffect(() => {
    setSurfaceMedia(url && type ? { url, type } : null);
    return () => setSurfaceMedia(null);
  }, [url, type]);
  return null;
}
