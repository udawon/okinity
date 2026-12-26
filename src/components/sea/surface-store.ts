/**
 * 첫 화면 바탕 — 어드민에서 사진·영상을 올렸으면 그것을 수면 자리에 쓴다.
 * 바다(Sea)는 레이아웃에, 어드민 값은 홈에 있어서 이 작은 저장소로 잇는다.
 */
export type SurfaceMedia = { url: string; type: 'image' | 'video' } | null;

let current: SurfaceMedia = null;
const listeners = new Set<(m: SurfaceMedia) => void>();

export function setSurfaceMedia(media: SurfaceMedia) {
  if (current?.url === media?.url) return;
  current = media;
  listeners.forEach((fn) => fn(current));
}

export function onSurfaceMedia(fn: (m: SurfaceMedia) => void): () => void {
  listeners.add(fn);
  fn(current);
  return () => void listeners.delete(fn);
}
