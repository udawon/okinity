import type { WaterZone } from '@/lib/sea-depth';
import { loadPicture, type Picture } from './load-picture';

/**
 * 수심마다 다른 물고기 — 포뇨강사의 영상에서 오려 낸 실제 물고기를 몸이 휘는 모양으로 헤엄치게 한다.
 * 바다만 보이는 구간에서 주로 지나가고, 손가락이나 마우스가 가까이 오면 비켜 간다.
 * 물고기가 사는 깊이는 임시 배치다(포뇨강사 확인 필요).
 */
type School = [names: string[], min: number, max: number, scale: number, speed: number];
type ZoneDef = { schools: (School | 'turtle')[]; wait: [number, number]; snow: number };

const ZONES: Record<WaterZone, ZoneDef> = {
  top: { schools: [[['serg1', 'serg3'], 4, 6, 0.42, 46]], wait: [8, 13], snow: 0 },
  shallow: {
    schools: [
      [['serg1', 'serg2', 'serg3', 'serg4'], 6, 10, 0.72, 58],
      [['thread1', 'thread2', 'thread3'], 2, 3, 0.8, 40],
      [['serg1', 'serg2'], 4, 6, 1, 66]
    ],
    wait: [4, 8],
    snow: 14
  },
  reef: {
    schools: [
      [['rabbit1', 'rabbit2'], 2, 4, 0.9, 50],
      [['vaga'], 2, 2, 0.75, 38],
      [['emperor'], 2, 4, 0.95, 56],
      [['wrasse'], 1, 1, 0.8, 74]
    ],
    wait: [4, 8],
    snow: 28
  },
  blue: {
    schools: [
      [['black1', 'black2'], 5, 8, 0.85, 62],
      [['emperor', 'rabbit2'], 3, 5, 0.7, 54]
    ],
    wait: [5, 9],
    snow: 44
  },
  deep: { schools: ['turtle', [['black1', 'black2'], 5, 9, 0.5, 44]], wait: [8, 13], snow: 80 },
  bottom: { schools: [[['emperor'], 2, 3, 0.7, 34], [['black1'], 2, 3, 0.45, 34]], wait: [10, 16], snow: 60 }
};

/** 깊이별 물 색 — 셰이더의 water() 와 같은 색. 먼 물고기일수록 이 색에 잠긴다. */
const WATER: [number, [number, number, number]][] = [
  [0, [40, 120, 150]],
  [0.14, [10, 92, 146]],
  [0.42, [6, 52, 110]],
  [0.74, [3, 30, 76]],
  [1, [2, 20, 54]]
];
function waterColor(depth: number): string {
  let i = 1;
  while (i < WATER.length - 1 && depth > WATER[i][0]) i++;
  const [d0, a] = WATER[i - 1];
  const [d1, b] = WATER[i];
  const k = Math.min(1, Math.max(0, (depth - d0) / (d1 - d0)));
  return a.map((v, n) => Math.round(v + (b[n] - v) * k)).join(',');
}

type Fish = {
  name: string;
  zone: WaterZone;
  x: number;
  y: number;
  width: number;
  dir: 1 | -1;
  speed: number;
  drift: number;
  near: number;
  tint: string;
  opacity: number;
  phase: number;
  pushX: number;
  pushY: number;
};
type Bubble = { x: number; y: number; r: number; phase: number; speed: number };

const TURTLE = { cols: 10, rows: 5, frames: 50 }; // 한 장에 50 동작. 휴대폰은 같은 그림의 작은 판(turtle-phone)
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export type FishState = { zone: WaterZone; depth: number; overSea: boolean; scrollBy: number; textBands: () => [number, number][] };

export function createFish(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d');
  if (!c) return null;

  let W = 0;
  let H = 0;
  let D = 1;
  let S = 1;
  const resize = () => {
    // 휴대폰은 주소창이 접히고 펴질 때마다 불린다 — 크기가 그대로면 지우고 다시 만들지 않는다
    if (W === canvas.clientWidth && H === canvas.clientHeight) return;
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    D = Math.min(window.devicePixelRatio || 1, 1.5);
    S = W < 861 ? 0.62 : 1;
    canvas.width = Math.round(W * D);
    canvas.height = Math.round(H * D);
  };
  resize();

  const images: Record<string, Picture | null> = {}; // null = 받는 중
  const load = (name: string): Picture | null => {
    if (images[name] === undefined) {
      images[name] = null;
      loadPicture(`/sea/fish/${name === 'turtle' && S < 1 ? 'turtle-phone' : name}.webp`)
        .then((picture) => (images[name] = picture))
        .catch(() => {});
    }
    return images[name];
  };
  const loadZone = (zone: WaterZone) =>
    ZONES[zone].schools.forEach((s) => (s === 'turtle' ? ['turtle'] : s[0]).forEach(load));

  const dyed = new Map<string, HTMLCanvasElement>();
  const dye = (name: string, tint: string, alpha: number) => {
    const key = `${name}|${tint}|${alpha.toFixed(1)}`;
    const hit = dyed.get(key);
    if (hit) return hit;
    const image = load(name);
    if (!image) return null;
    const out = document.createElement('canvas');
    out.width = image.width;
    out.height = image.height;
    const x = out.getContext('2d')!;
    x.drawImage(image, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = `rgba(${tint},${alpha.toFixed(1)})`;
    x.fillRect(0, 0, out.width, out.height);
    if (dyed.size > 40) dyed.delete(dyed.keys().next().value!); // 오래된 것부터 버려 기억 공간을 지킨다
    dyed.set(key, out);
    return out;
  };

  let fish: Fish[] = [];
  let bubbles: Bubble[] = [];
  let wait = 1.2;
  let zone: WaterZone | '' = '';
  const turns: Partial<Record<WaterZone, number>> = {}; // 구역마다 첫 무리부터 차례로 — 처음 만나는 것이 늘 볼만하게
  let px = -1e4;
  let py = -1e4;

  const spawn = (s: FishState) => {
    const def = ZONES[s.zone];
    const turn = turns[s.zone] ?? 0;
    turns[s.zone] = turn + 1;
    const pick = def.schools[turn % def.schools.length];
    // 첫 화면에서는 글씨 뒤로 지나가지 않게 오른쪽 위에서만 나타난다
    const hero = s.zone === 'top';
    const dir: 1 | -1 = hero || Math.random() < 0.5 ? -1 : 1;
    const tint = waterColor(s.depth);
    if (pick === 'turtle') {
      if (!load('turtle')) {
        turns[s.zone] = turn; // 그림이 아직 안 왔으면 다음 차례에 다시
        return;
      }
      fish.push({
        name: 'turtle', zone: s.zone, tint, opacity: 0, dir,
        x: dir > 0 ? W * 0.02 : W * 0.98,
        y: (s.overSea ? rand(0.5, 0.74) : rand(0.34, 0.58)) * H,
        width: (W < 861 ? 330 : 580) * rand(0.9, 1.05),
        speed: 58 * S + 14, drift: 0, near: 1, phase: 0, pushX: 0, pushY: 0
      });
      return;
    }
    const [names, min, max, scale, speed] = pick;
    const count = Math.round(rand(min, max));
    const far = s.overSea ? rand(0.45, 1) : rand(0, 0.8);
    const spread = (hero ? 40 : 40 + count * 15) * S;
    const bands = hero ? [] : s.textBands();
    const hits = (y: number) => bands.some(([a, b]) => y > a - spread && y < b + spread);
    let y0 = (hero ? rand(0.16, 0.26) : s.overSea ? rand(0.42, 0.85) : rand(0.24, 0.72)) * H;
    for (let i = 0; i < 12 && hits(y0); i++) y0 = rand(0.12, 0.9) * H;
    for (let i = 0; i < count; i++) {
      const near = Math.min(1, Math.max(0.15, far * 0.55 + rand(0.15, 0.55)));
      const width = 300 * scale * (0.34 + near * 0.66) * S;
      fish.push({
        name: names[i % names.length], zone: s.zone, tint, dir, width, near,
        x: s.overSea
          ? W * (dir > 0 ? rand(0.02, 0.4) : rand(hero ? 0.8 : 0.6, 0.98))
          : (dir > 0 ? -width : W + width) - dir * rand(0, count * 56 * S + 40),
        opacity: s.overSea ? 0 : 1,
        y: y0 + rand(-1, 1) * spread,
        speed: speed * (0.55 + near * 0.6) * rand(0.88, 1.12) * (S * 0.4 + 0.6),
        drift: 0, phase: rand(0, 9), pushX: 0, pushY: 0
      });
    }
  };

  const bubble = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++)
      bubbles.push({ x: x + rand(-12, 12), y: y + rand(-8, 26), r: rand(1.2, 5.2) * (S * 0.3 + 0.7), phase: rand(0, 6), speed: rand(50, 105) });
  };

  const flecks = Array.from({ length: 84 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), p: rand(0, 6) }));
  let snow = 0;
  const drawSnow = (dt: number, dy: number, target: number) => {
    snow += (target - snow) * Math.min(1, dt);
    const n = Math.round(snow * (S < 1 ? 0.6 : 1));
    c.fillStyle = '#cfeaff';
    for (let i = 0; i < n; i++) {
      const q = flecks[i];
      q.p += dt * 0.5;
      q.x = (q.x + Math.sin(q.p) * 0.00025 + 1) % 1;
      q.y = (((q.y + (dt * (5 + q.z * 9) - dy * (0.3 + q.z * 0.7)) / H) % 1) + 1) % 1;
      c.globalAlpha = 0.08 + q.z * 0.3;
      c.beginPath();
      c.arc(q.x * W, q.y * H, 0.6 + q.z * q.z * 2, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  };

  // 나타나고 사라지는 동안에는 여기 한 번 그린 뒤 통째로 흐리게 옮긴다(조각이 겹친 자리가 세로줄로 보이지 않게)
  const scratch = document.createElement('canvas');
  const sx = scratch.getContext('2d')!;

  const drawFish = (f: Fish, t: number, dt: number) => {
    const turtle = f.name === 'turtle' ? load('turtle') : null;
    const image = turtle ?? dye(f.name, f.tint, 0.7 - f.near * 0.5);
    if (!image) return;
    c.save();
    c.globalAlpha = f.opacity;
    c.translate(f.x, f.y);
    c.scale(f.dir, 1);
    c.rotate(Math.max(-0.35, Math.min(0.35, ((f.drift + f.pushY) / (f.speed + 60)) * 0.7)));
    if (turtle) {
      const last = TURTLE.frames - 1;
      let k = Math.floor(t * 9) % (last * 2);
      if (k > last) k = last * 2 - k;
      // 큰 그림을 통째로 물들이지 않고, 지금 동작 하나만 작은 자리에서 물들여 옮긴다
      const w = turtle.width / TURTLE.cols;
      const h = turtle.height / TURTLE.rows;
      scratch.width = w;
      scratch.height = h;
      sx.drawImage(turtle, (k % TURTLE.cols) * w, Math.floor(k / TURTLE.cols) * h, w, h, 0, 0, w, h);
      sx.globalCompositeOperation = 'source-atop';
      sx.fillStyle = `rgba(${f.tint},.2)`;
      sx.fillRect(0, 0, w, h);
      const tall = (f.width * h) / w;
      c.drawImage(scratch, 0, 0, w, h, -f.width / 2, -tall / 2, f.width, tall);
      c.restore();
      return;
    }
    // 몸을 세로로 잘게 나눠 꼬리로 갈수록 크게 휘게 그린다
    const N = 26;
    const sw = image.width / N;
    const h = (f.width * image.height) / image.width;
    const dash = 1 + Math.min(2, Math.hypot(f.pushX, f.pushY) / 60);
    f.phase += dt * dash * (5.5 + f.speed * 0.045);
    const fading = f.opacity < 0.99;
    const g = fading ? sx : c;
    const boxW = f.width * 1.1;
    const boxH = h * 1.2;
    if (fading) {
      scratch.width = Math.ceil(boxW * D); // 크기를 다시 넣으면 비워진다
      scratch.height = Math.ceil(boxH * D);
      sx.setTransform(D, 0, 0, D, (boxW / 2) * D, (boxH / 2) * D);
    }
    let x = f.width / 2;
    for (let j = N - 1; j >= 0; j--) {
      const u = 1 - j / N;
      const wave = Math.sin(f.phase - u * 2.3);
      const dw = (f.width / N) * Math.cos(1.05 * Math.pow(u, 1.7) * wave);
      const k = 1 + 0.05 * u * wave;
      x -= dw;
      g.drawImage(image, j * sw, 0, sw, image.height, x - 0.4, (-h / 2) * k, dw + 0.8, h * k);
    }
    if (fading) c.drawImage(scratch, -boxW / 2, -boxH / 2, boxW, boxH);
    c.restore();
  };

  return {
    resize,
    pointer(x: number, y: number) {
      px = x;
      py = y;
    },
    bubble,
    /** 지금 화면에 있는 물고기 수 — 점검용 */
    count: () => fish.length,
    draw(t: number, dt: number, s: FishState) {
      if (s.zone !== zone) {
        zone = s.zone;
        loadZone(zone);
        wait = Math.min(wait, s.overSea ? 0.1 : 2.5);
      }
      wait -= dt;
      const crowd = S < 1 ? 14 : 22;
      if (wait <= 0 && fish.length < crowd) {
        spawn(s);
        const [a, b] = ZONES[s.zone].wait;
        wait = turns[s.zone] ? rand(a, b) * (s.overSea ? 0.62 : 1.25) : 0.3;
        if (s.overSea && Math.random() < 0.5) bubble(rand(0.15, 0.85) * W, H + 20, 7);
      }
      c.setTransform(D, 0, 0, D, 0, 0);
      c.clearRect(0, 0, W, H);
      drawSnow(dt, s.scrollBy, ZONES[s.zone].snow);
      fish.sort((a, b) => a.near - b.near);
      fish = fish.filter((f) => {
        const dx = f.x - px;
        const dy = f.y - py;
        const dist = Math.hypot(dx, dy);
        const reach = (f.name === 'turtle' ? 120 : 170) * S + f.width * 0.2;
        if (dist < reach) {
          const push = (1 - dist / reach) * (f.name === 'turtle' ? 160 : 900) * dt;
          f.pushX += (dx / (dist || 1)) * push;
          f.pushY += (dy / (dist || 1)) * push;
        }
        f.pushX *= 1 - 1.5 * dt;
        f.pushY *= 1 - 1.5 * dt;
        f.drift = Math.sin(t * 0.6 + f.width) * 7;
        f.x += (f.dir * f.speed + f.pushX) * dt;
        const home = f.zone === s.zone;
        // 가라앉는 만큼 물고기는 위로 지나간다. 가까운 물고기일수록 빨리.
        f.y += (f.drift + f.pushY) * dt - s.scrollBy * (home ? 0.22 + f.near * 0.42 : 0.95);
        f.opacity = Math.max(0, Math.min(1, f.opacity + (home ? dt / 1.4 : -dt / 1.6)));
        if (!home && f.opacity <= 0) return false;
        drawFish(f, t, dt);
        const inX = f.dir > 0 ? f.x < W + f.width : f.x > -f.width;
        return inX && f.y > -f.width && f.y < H + f.width;
      });
      bubbles = bubbles.filter((b) => {
        b.y -= b.speed * dt + s.scrollBy * 0.5;
        b.x += Math.sin(t * 5 + b.phase) * 0.5;
        c.beginPath();
        c.ellipse(b.x, b.y, b.r * 1.12, b.r * 0.9, 0, 0, 7);
        c.strokeStyle = 'rgba(235,250,255,.62)';
        c.lineWidth = Math.max(0.8, b.r * 0.2);
        c.stroke();
        c.beginPath();
        c.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.24, 0, 7);
        c.fillStyle = 'rgba(255,255,255,.85)';
        c.fill();
        return b.y > -20;
      });
    }
  };
}
