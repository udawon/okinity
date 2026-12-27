import { describe, expect, it } from 'vitest';
import { cdnMedia, mediaKind, photoAt, photoSet } from './media';

describe('mediaKind — 배경 미디어 종류는 파일로 판단', () => {
  it('영상·이미지 확장자는 선택값과 무관하게 파일을 따른다', () => {
    expect(mediaKind('https://x/hero/a.mp4', 'image')).toBe('video');
    expect(mediaKind('https://x/hero/a.webm?v=1', 'image')).toBe('video');
    expect(mediaKind('https://x/hero/a.jpg', 'video')).toBe('image');
    expect(mediaKind('/images/hero.webp', 'video')).toBe('image');
  });
  it('확장자로 알 수 없으면 저장된 선택값, 그것도 없으면 이미지', () => {
    expect(mediaKind('https://cdn.example.com/stream/123', 'video')).toBe('video');
    expect(mediaKind('https://cdn.example.com/stream/123', undefined)).toBe('image');
  });
});

describe('photoSet — 사진은 칸에 맞는 크기로 줄여 보낸다', () => {
  it('어드민 사진은 여러 너비를 내놓고 브라우저가 고른다', () => {
    const src = cdnMedia('https://p.supabase.co/storage/v1/object/public/media/gallery/1-a.jpg');
    expect(photoAt(src, 640)).toBe('/_next/image?url=%2Fcdn%2Fmedia%2Fgallery%2F1-a.jpg&w=640&q=75');
    expect(photoSet(src)?.split(', ').map((s) => s.split(' ')[1])).toEqual(['384w', '640w', '828w', '1200w', '1920w']);
  });
  it('줄일 수 없는 주소는 원본을 그대로 쓴다', () => {
    for (const src of ['https://example.com/a.jpg', '/cdn/media/a.gif', '/cdn/media/a.mp4', '/cdn/media/a.jpg?v=1', '']) {
      expect(photoSet(src)).toBeUndefined();
      expect(photoAt(src, 640)).toBeUndefined();
    }
  });
});
