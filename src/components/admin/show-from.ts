/** 단계를 넘길 때 — 일하는 자리를 메뉴 띠 바로 아래로. 거기까지 못 내려가는 짧은 화면이면 맨 위로(제목이 띠에 반쯤 가리지 않게). */
export function showFrom(el: HTMLElement | null) {
  if (!el) return;
  const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) || 72;
  const y = el.getBoundingClientRect().top + window.scrollY - bar - 18;
  const room = document.documentElement.scrollHeight - window.innerHeight;
  window.scrollTo(0, y <= room ? y : 0);
}

/** 글 길이만큼 칸이 늘어난다 */
export function grow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  const y = window.scrollY; // 잠깐 줄었다 늘어나는 사이 화면이 튀지 않게
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 4}px`;
  if (window.scrollY !== y) window.scrollTo(0, y);
}
