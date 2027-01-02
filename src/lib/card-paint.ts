import type { Card, Shot } from './cards';
import { cdnMedia } from './media';

/**
 * 카드 그리기(브라우저 캔버스) — 카드마다 따로 꾸미지 않고, 사진들을 물속에서 이어 붙인 긴 띠 하나를 만든 뒤
 * 한 장씩 잘라 낸다. 그래서 넘기면 다음 사진이 물빛 속에서 떠오르고, 갈수록 깊어진다.
 * 글은 사진의 조용한 자리에 놓고, 그늘은 글 뒤에만 옅게 깐다. 바다와 사람이 가장 또렷해야 한다.
 */
export type Size = { w: number; h: number };
export const SIZES = { feed: { w: 1080, h: 1350 }, tall: { w: 1080, h: 1920 }, square: { w: 1080, h: 1080 } } as const;

type Photo = { img: HTMLImageElement; fx: number; fy: number; signed: boolean; light: number };
const MELT = 150; // 이웃 사진과 섞이는 폭(한쪽)
const EDGE = 76;
const TITLE = 'Title, TitleMore, sans-serif';
const BODY = 'Paperlogy, PaperlogyMore, sans-serif';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext('2d', { willReadFrequently: w < 200 })!];
}

const photos = new Map<string, Promise<Photo>>();
export function loadPhoto(url: string): Promise<Photo> {
  const kept = photos.get(url);
  if (kept) return kept;
  const made = new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => done(img);
    img.onerror = () => fail(new Error('사진을 불러오지 못했어요.'));
    img.src = cdnMedia(url);
  }).then(read);
  photos.set(url, made);
  made.catch(() => photos.delete(url));
  return made;
}

/** 사진을 읽는다 — 주인공이 있는 자리, 밝기, 아래 가운데에 강사의 서명이 있는지 */
function read(img: HTMLImageElement): Photo {
  const w = 72;
  const h = Math.max(24, Math.round((w * img.height) / img.width));
  const [, x] = sheet(w, h);
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < lum.length; i++) sum += lum[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  const mean = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < d.length; i += 4) s += d[i]; return s / lum.length; });
  const score: { s: number; x: number; y: number }[] = [];
  for (let r = 1; r < h - 1; r++)
    for (let c = 1; c < w - 1; c++) {
      const i = r * w + c;
      const edge = Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + w] - lum[i - w]);
      const odd = Math.hypot(d[i * 4] - mean[0], d[i * 4 + 1] - mean[1], d[i * 4 + 2] - mean[2]);
      const near = Math.exp(-(((c / w - 0.5) ** 2) / 0.1 + ((r / h - 0.5) ** 2) / 0.14));
      score.push({ s: (edge + odd * 0.45) * near, x: c / w, y: r / h });
    }
  const top = score.sort((a, b) => b.s - a.s).slice(0, Math.ceil(score.length * 0.1));
  const all = top.reduce((n, p) => n + p.s, 0) || 1;
  // 서명은 늘 아래 가운데의 가는 흰 글씨다
  const [sw, sh] = [340, 90];
  const [, y] = sheet(sw, sh);
  y.drawImage(img, img.width * 0.42, img.height * 0.9, img.width * 0.17, img.height * 0.09, 0, 0, sw, sh);
  const s = y.getImageData(0, 0, sw, sh).data;
  let white = 0;
  for (let i = 0; i < s.length; i += 4) if (Math.min(s[i], s[i + 1], s[i + 2]) > 196) white++;
  const part = white / (sw * sh);
  return { img, light: sum / lum.length, signed: part > 0.004 && part < 0.3, fx: top.reduce((n, p) => n + p.x * p.s, 0) / all, fy: top.reduce((n, p) => n + p.y * p.s, 0) / all };
}

/** 사진의 어디를 잘라 쓸지 — 주인공을 가운데에 두되, 서명은 통째로 넣거나 통째로 뺀다. view: 카드 한 장이 보이는 구간(판 안의 좌우) */
function crop(p: Photo, shot: Shot, w: number, h: number, view: [number, number], rise = 0.5, unsigned = false) {
  // 아래가 물빛으로 녹는 모양에서는 서명이 반쯤 비쳐 지저분하다 — 서명 위까지만 쓴다
  const tallest = unsigned ? p.img.height * 0.895 : p.img.height;
  const k = Math.max(w / p.img.width, h / tallest);
  const [sw, sh] = [w / k, h / k];
  const mid = (view[0] + view[1]) / 2 / k;
  let x = clamp((shot.fx ?? p.fx) * p.img.width - mid, 0, p.img.width - sw);
  const y = clamp((shot.fy ?? p.fy) * p.img.height - sh * rise, 0, tallest - sh);
  if (p.signed && y + sh > p.img.height * 0.93) {
    const [a, b] = [p.img.width * 0.425, p.img.width * 0.59];
    const [l, r] = [x + view[0] / k, x + view[1] / k];
    if (a < l && b > l) x = clamp(x - (l - a), 0, p.img.width - sw);
    else if (b > r && a < r) x = clamp(x + (b - r), 0, p.img.width - sw);
  }
  return { x, y, sw, sh };
}

const smooth = (g: CanvasGradient, from: number, to: number) => {
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    g.addColorStop(mix(from, to, t), `rgba(0,0,0,${t * t * (3 - 2 * t)})`);
  }
  return g;
};

/** 깊이 0(수면)~1(바닥)의 물빛 — 손님 사이트의 바다와 같은 줄기 */
const SEA = [[14, 112, 176], [8, 78, 138], [5, 50, 98], [3, 30, 62], [2, 20, 42]];
function water(t: number): string {
  const p = clamp(t, 0, 1) * (SEA.length - 1);
  const i = Math.min(SEA.length - 2, Math.floor(p));
  return `rgb(${SEA[i].map((c, k) => Math.round(mix(c, SEA[i + 1][k], p - i))).join(',')})`;
}

// ── 글 ────────────────────────────────────────────────────────────────

const NBSP = '\u00a0';
/** 줄 끝에서 떨어지면 읽기 나쁜 말 — "만 5세", "한 분" */
const TOGETHER = /만 (?=\d)|[한두세네몇] (?=[명분장번곳잔m])/g;
/** 낱말을 자르지 않고, 줄 길이가 고르게. "8월 4일, 푸른동굴"은 쉼표에서 나눈다 */
function wrap(x: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.replace(TOGETHER, (m) => m.replace(' ', NBSP)).split(' ');
  const fit = (width: number) => {
    const out: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && x.measureText(next).width > width) {
        out.push(cur);
        cur = w;
      } else cur = next;
    }
    return [...out, cur];
  };
  const least = fit(max).length;
  let [lo, hi] = [0, max];
  for (let i = 0; i < 9; i++) {
    const m = (lo + hi) / 2;
    if (fit(m).length <= least && fit(m).every((l) => x.measureText(l).width <= max)) hi = m;
    else lo = m;
  }
  return fit(hi);
}

type Line = { text: string; font: string; size: number; gap: number; tone: string; space: number };
function setFont(x: CanvasRenderingContext2D, l: Pick<Line, 'font' | 'size' | 'space'>) {
  x.font = `${l.font.startsWith('Title') ? 700 : l.font.includes('!') ? 500 : 800} ${l.size}px ${l.font.replace('!', '')}`;
  (x as unknown as { letterSpacing: string }).letterSpacing = `${l.space}px`;
}
/** 큰 글 — 세 줄이 넘지 않게 크기를 맞춘다 */
function big(x: CanvasRenderingContext2D, text: string, width: number, size: number, font = TITLE, rows = 3): Line[] {
  const parts = font === TITLE && /^.{2,8}, ./.test(text) ? text.split(', ') : text.split('\n');
  for (let s = size; ; s -= 4) {
    const l = { font, size: s, space: font === TITLE ? -s * 0.045 : -s * 0.03 };
    setFont(x, l);
    const lines = parts.flatMap((p) => wrap(x, p, width));
    if (s <= 48 || (lines.length <= rows && lines.every((t) => x.measureText(t).width <= width)))
      return lines.map((t) => ({ ...l, text: t, gap: s * (font === TITLE ? 1.18 : 1.34), tone: '#fff' }));
  }
}
function small(x: CanvasRenderingContext2D, text: string, width: number, size: number, tone: string, light = false): Line[] {
  const l = { font: light ? `!${BODY}` : BODY, size, space: -size * 0.02 };
  setFont(x, l);
  return wrap(x, text, width).map((t) => ({ ...l, text: t, gap: size * (light ? 1.52 : 1.34), tone }));
}
const tall = (b: Line[]) => b.reduce((n, l) => n + l.gap, 0);
function write(x: CanvasRenderingContext2D, lines: Line[], left: number, top: number, shade = true) {
  x.textBaseline = 'middle';
  x.shadowColor = shade ? 'rgba(0,22,54,.5)' : 'transparent';
  x.shadowBlur = shade ? 20 : 0;
  let y = top;
  for (const l of lines) {
    setFont(x, l);
    x.fillStyle = l.tone;
    x.fillText(l.text, left, y + l.gap / 2);
    y += l.gap;
  }
  x.shadowBlur = 0;
}

// ── 한 벌 ─────────────────────────────────────────────────────────────

type Words = { lines: Line[]; at: 'top' | 'bottom' };
export type Deck = { card: Card; photos: Photo[]; logo: HTMLImageElement };

export async function prepare(card: Card, base = ''): Promise<Deck> {
  const text = [card.title, card.sub, ...card.shots.flatMap((s) => [s.head, s.line]), '가'].join(' ');
  const [shots, logo] = await Promise.all([
    Promise.all(card.shots.map((s) => loadPhoto(s.url))),
    new Promise<HTMLImageElement>((done, fail) => {
      const i = new Image();
      i.onload = () => done(i);
      i.onerror = () => fail(new Error('로고를 불러오지 못했어요.'));
      i.src = `${base}/brand/logo-white.png`;
    }),
    ...['700 90px Title', '700 90px TitleMore', '800 50px Paperlogy', '800 50px PaperlogyMore', '500 50px Paperlogy', '500 50px PaperlogyMore'].map((f) => document.fonts.load(f, text))
  ]);
  return { card, photos: shots, logo };
}

/** 표지는 그대로 두고, 나머지는 밝은 사진에서 어두운 사진으로 — 넘길수록 물속으로 내려가게. 얹은 말의 차례는 그대로다. */
export function diveOrder(deck: Deck): Shot[] {
  const { card, photos: ps } = deck;
  if (card.kind === 'info') {
    // 여행 정보 — 밝은 바다로 시작해 갈수록 깊은 사진으로
    const light = new Map(card.shots.map((s, i) => [s.url, ps[i].light]));
    const was = [...light.keys()];
    const now = [...was].sort((a, b) => light.get(b)! - light.get(a)!);
    return card.shots.map((s) => ({ ...s, url: now[was.indexOf(s.url)] }));
  }
  if (card.kind !== 'log') return card.shots;
  const rest = card.shots.slice(1).map((s, i) => ({ s, light: ps[i + 1].light })).sort((a, b) => b.light - a.light);
  return [card.shots[0], ...rest.map(({ s }, i) => ({ ...s, head: card.shots[i + 1].head, line: card.shots[i + 1].line }))];
}

/** 카드 수 — 마지막은 로고가 있는 깊은 바다 */
export const countOf = (card: Card) => card.shots.length + 1;

export function paint(deck: Deck, size: Size, scale = 1): HTMLCanvasElement[] {
  const { card, photos: ps, logo } = deck;
  const { w: W, h: H } = size;
  const n = countOf(card);
  const info = card.kind === 'info';
  const isTall = H > W * 1.5;
  const wide = W - EDGE * 2;
  const [, ruler] = sheet(10, 10);

  // 사진이 차지하는 높이 — 정보 카드와 세로 화면에서는 사진 아래가 물빛으로 녹고 글은 그 아래에 놓인다
  const band = info ? Math.round(H * (isTall ? 0.5 : 0.56)) : isTall ? Math.round(H * 0.74) : H;
  const melts = band < H;

  // 같은 사진이 이어지면 한 장으로 넓게 편다
  const runs: { from: number; to: number; shot: Shot; photo: Photo }[] = [];
  card.shots.forEach((shot, i) => {
    const last = runs.at(-1);
    if (last && last.shot.url === shot.url && info) last.to = i;
    else runs.push({ from: i, to: i, shot, photo: ps[i] });
  });

  const words = card.shots.map((s, i): Words | null => {
    const at = s.at ?? 'bottom';
    if (i === 0) {
      const lines = big(ruler, card.title, wide, info ? 136 : isTall ? 116 : 124);
      return { at, lines: card.sub ? [...lines, { ...small(ruler, ' ', wide, 18, '#fff')[0] }, ...small(ruler, card.sub, wide, card.kind === 'event' ? 52 : 44, '#fff')] : lines };
    }
    if (info) return { at: 'bottom', lines: [...big(ruler, s.head, wide, 70, BODY, 2), { ...small(ruler, ' ', wide, 18, '#fff')[0] }, ...small(ruler, s.line, wide, s.line.length > 84 ? 45 : 49, '#dcebf6', true)] };
    return s.line ? { at, lines: big(ruler, s.line, wide, 58, BODY, 3) } : null;
  });

  // 판 위에 놓인 사진 — 카드마다 다시 쓰므로 한 번만 만든다
  const layers = runs.map((r) => {
    const l = r.from ? MELT : 0;
    const end = r.to === n - 2;
    const tail = end ? W * 0.3 : MELT; // 마지막 사진은 로고가 나오기 전에 깊은 물속으로 사라진다
    const width = (r.to - r.from + 1) * W + l + tail;
    const [c, x] = sheet(width * scale, band * scale);
    x.scale(scale, scale);
    x.imageSmoothingQuality = 'high';
    const own = words[r.from];
    const rise = melts ? 0.4 : own ? (own.at === 'top' ? 0.62 : 0.42) : 0.5;
    const a = crop(r.photo, r.shot, width, band, [l, width - tail], rise, melts);
    x.drawImage(r.photo.img, a.x, a.y, a.sw, a.sh, 0, 0, width, band);
    x.globalCompositeOperation = 'destination-in';
    if (l) {
      x.fillStyle = smooth(x.createLinearGradient(0, 0, MELT * 2, 0), 0, 1);
      x.fillRect(0, 0, width, band);
    }
    if (end) {
      x.fillStyle = smooth(x.createLinearGradient(width, 0, width - tail, 0), 0, 1);
      x.fillRect(0, 0, width, band);
    }
    if (melts && !end) {
      x.fillStyle = smooth(x.createLinearGradient(width, 0, width - MELT, 0), 0, 1);
      x.fillRect(0, 0, width, band);
    }
    if (melts) {
      x.fillStyle = smooth(x.createLinearGradient(0, band, 0, band * (info ? 0.56 : 0.66)), 0, 1);
      x.fillRect(0, 0, width, band);
    }
    return { c, left: r.from * W - l, width };
  });

  // 글 뒤의 그늘 — 카드 경계에서 끊기지 않게 이웃과 이어서 옅어진다
  const reaches = { top: 0, bottom: 0 };
  for (const t of words) if (t) reaches[t.at] = Math.max(reaches[t.at], 330 + tall(t.lines));
  const need = (i: number, at: 'top' | 'bottom') => (!melts && words[i]?.at === at ? 1 : 0);

  return Array.from({ length: n }, (_, i) => {
    const [c, x] = sheet(W * scale, H * scale);
    x.scale(scale, scale);
    x.imageSmoothingQuality = 'high';

    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, water(i / n));
    g.addColorStop(1, water((i + 1) / n));
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    const floor = x.createLinearGradient(0, H * 0.45, 0, H);
    floor.addColorStop(0, 'rgba(1,16,38,0)');
    floor.addColorStop(1, 'rgba(1,16,38,.42)');
    x.fillStyle = floor;
    x.fillRect(0, 0, W, H);
    for (const l of layers) if (l.left < (i + 1) * W && l.left + l.width > i * W) x.drawImage(l.c, l.left - i * W, 0, l.width, band);

    if (!melts) {
      // 깊어질수록 조금씩 어둡게
      const deep = (k: number) => 0.2 * clamp(k / Math.max(1, n - 2), 0, 1) ** 1.4;
      const dark = x.createLinearGradient(0, 0, W, 0);
      dark.addColorStop(0, `rgba(1,20,50,${deep(i - 0.5)})`);
      dark.addColorStop(1, `rgba(1,20,50,${deep(i + 0.5)})`);
      x.fillStyle = dark;
      x.fillRect(0, 0, W, H);
    }

    if (i === n - 1) {
      const glow = x.createRadialGradient(W * 0.62, 0, 0, W * 0.62, 0, W * 0.6);
      glow.addColorStop(0, 'rgba(40,140,206,.5)');
      glow.addColorStop(0.5, 'rgba(18,90,150,.2)');
      glow.addColorStop(1, 'rgba(2,24,52,0)');
      x.fillStyle = glow;
      x.fillRect(0, 0, W, H);
      const lw = 470;
      const lh = (lw * logo.height) / logo.width;
      const y = isTall ? H * 0.4 : H * 0.44;
      x.drawImage(logo, (W - lw) / 2, y - lh, lw, lh);
      x.textAlign = 'center';
      write(x, [...small(ruler, '오키나와, 한국인 강사와 함께하는 바다', wide, 40, '#d9e8f3', true), ...small(ruler, 'okinity.com', wide, 40, '#fff')], W / 2, y + 42, false);
      x.textAlign = 'left';
      return c;
    }

    if (!melts) {
      for (const at of ['top', 'bottom'] as const) {
        const [p, me, q] = [need(i - 1, at), need(i, at), need(i + 1, at)];
        if (p + me + q === 0) continue;
        const reach = reaches[at];
        const [v, y] = sheet(W * scale, H * scale);
        y.scale(scale, scale);
        const s = at === 'top' ? y.createLinearGradient(0, 0, 0, reach) : y.createLinearGradient(0, H, 0, H - reach);
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          s.addColorStop(t, `rgba(1,26,60,${0.58 * (1 - t * t * (3 - 2 * t))})`);
        }
        y.fillStyle = s;
        y.fillRect(0, 0, W, H);
        y.globalCompositeOperation = 'destination-in';
        const side = y.createLinearGradient(0, 0, W, 0);
        side.addColorStop(0, `rgba(0,0,0,${(p + me) / 2})`);
        side.addColorStop(0.2, `rgba(0,0,0,${me})`);
        side.addColorStop(0.8, `rgba(0,0,0,${me})`);
        side.addColorStop(1, `rgba(0,0,0,${(me + q) / 2})`);
        y.fillStyle = side;
        y.fillRect(0, 0, W, H);
        x.drawImage(v, 0, 0, W, H);
      }
    }
    const t = words[i];
    if (t) {
      const h = tall(t.lines);
      const y = info ? band * (i ? 0.9 : 0.93) : isTall ? band * 0.9 : t.at === 'top' ? 84 : H - (ps[i].signed ? 176 : 124) - h;
      write(x, t.lines, EDGE, y, !melts);
    }
    return c;
  });
}

/** 글을 얹을 조용한 자리 — 위와 아래 가운데 무늬가 적은 쪽. 주인공이 있는 쪽은 피한다. */
export function quietSide(photo: Photo, shot: Shot): 'top' | 'bottom' {
  const [w, h] = [40, 50];
  const [, x] = sheet(w, h);
  const a = crop(photo, shot, 1080, 1350, [0, 1080]);
  x.drawImage(photo.img, a.x, a.y, a.sw, a.sh, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const busy = (from: number, to: number) => {
    let s = 0;
    for (let r = from; r < to - 1; r++) for (let c = 2; c < w * 0.72; c++) {
      const i = (r * w + c) * 4;
      s += Math.abs(d[i + 1] - d[i + 5]) + Math.abs(d[i + 1] - d[i + 1 + w * 4]);
    }
    return s / (to - from);
  };
  const at = ((shot.fy ?? photo.fy) * photo.img.height - a.y) / a.sh;
  const top = busy(2, 19) * (at < 0.42 ? 1.5 : 1);
  const bottom = busy(30, 47) * (at > 0.58 ? 1.5 : 1);
  return top < bottom * 0.9 ? 'top' : 'bottom';
}

/** 처음 만든 초안을 사진에 맞춰 정리한다 — 깊어지는 차례와 글자리. 사람이 고친 뒤에는 부르지 않는다. */
export function compose(deck: Deck): Deck {
  const shots = diveOrder(deck);
  const by = new Map(deck.card.shots.map((s, i) => [s.url, deck.photos[i]]));
  return {
    ...deck,
    card: { ...deck.card, shots: shots.map((s) => ({ ...s, at: s.at ?? quietSide(by.get(s.url)!, s) })) },
    photos: shots.map((s) => by.get(s.url)!)
  };
}

export const toJpeg = (c: HTMLCanvasElement, quality = 0.9): Promise<Blob> =>
  new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('그림을 만들지 못했어요.'))), 'image/jpeg', quality));
