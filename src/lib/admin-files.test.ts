import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

/** /admin 아래 주소는 로그인 전에 모두 로그인 화면으로 보낸다(middleware) → 그림을 두면 로그인 화면에서 깨진다. */
describe('어드민 그림 파일', () => {
  it('잠긴 /admin 주소에 두지 않는다', () => {
    expect(existsSync(join(ROOT, 'public/admin'))).toBe(false);
  });

  it('쓰는 그림이 실제로 있다', () => {
    const used = files(join(ROOT, 'src'))
      .filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith('.test.ts'))
      .flatMap((f) => readFileSync(f, 'utf8').match(/\/(admin|deck)\/[\w-]+\.(webp|png|jpg|svg)/g) ?? []);
    expect(used.length).toBeGreaterThan(0);
    for (const path of used) expect(existsSync(join(ROOT, 'public', path)), path).toBe(true);
    expect(used.filter((p) => p.startsWith('/admin/'))).toEqual([]);
  });
});
