import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getTourCatalogEntry } from '@/lib/tour';
import { MOMENTS } from './moment-photos';

describe('홈 손님 사진', () => {
  it.each(MOMENTS)('$id — 큰 사진·작은 사진 파일과 투어가 모두 있다', (m) => {
    expect(existsSync(join(process.cwd(), `public/moments/${m.id}.webp`))).toBe(true);
    expect(existsSync(join(process.cwd(), `public/moments/${m.id}-s.webp`))).toBe(true);
    expect(getTourCatalogEntry(m.tour)).toBeTruthy();
  });
});
