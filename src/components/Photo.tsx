'use client';

import { useEffect, useRef, useState, type ComponentProps, type RefObject } from 'react';
import { photoAt, photoSet } from '@/lib/media';

type Props = Omit<ComponentProps<'img'>, 'src' | 'srcSet' | 'ref'> & {
  src: string;
  alt: string;
  ref?: RefObject<HTMLImageElement | null>;
};

/**
 * 어드민에서 올린 사진 — 놓일 자리에 맞는 크기로 줄여 받는다. 원본(2400px)을 그대로 쓰면 휴대폰이 사진을
 * 푸느라 스크롤이 끊긴다. 줄이기가 실패하면 원본으로 돌아간다.
 * sizes 를 주면 정해진 칸을 채우는 사진, 안 주면 제 크기대로 놓이는 사진(휴대폰에서만 줄인다).
 */
export default function Photo({ src, alt, sizes, ref, ...rest }: Props) {
  const own = useRef<HTMLImageElement>(null);
  const at = ref ?? own;
  const [raw, setRaw] = useState(false);
  // 화면이 준비되기 전에 이미 실패한 사진은 onError 를 놓친다
  useEffect(() => {
    const el = at.current;
    if (el?.complete && !el.naturalWidth && el.currentSrc.includes('/_next/image')) setRaw(true);
  }, [at, src]);

  const fail = () => setRaw(true);
  if (sizes) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...rest} ref={at} sizes={sizes} srcSet={raw ? undefined : photoSet(src)} src={src} alt={alt} onError={fail} />;
  }
  const small = raw ? undefined : photoAt(src, 1200);
  return (
    <picture className="contents">
      {small && <source media="(max-width: 860px)" srcSet={small} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...rest} ref={at} src={src} alt={alt} onError={fail} />
    </picture>
  );
}
