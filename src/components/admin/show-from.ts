/** 단계를 넘길 때 — 일하는 자리를 메뉴 띠 바로 아래로. 거기까지 못 내려가는 짧은 화면이면 맨 위로(제목이 띠에 반쯤 가리지 않게). */
export function showFrom(el: HTMLElement | null) {
  if (!el) return;
  const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) || 72;
  const y = el.getBoundingClientRect().top + window.scrollY - bar - 18;
  const room = document.documentElement.scrollHeight - window.innerHeight;
  window.scrollTo(0, y <= room ? y : 0);
}
