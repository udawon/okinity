'use client';

import { useEffect, useRef, useState } from 'react';

type Day = { day: string; impressions: number; clicks: number };
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
const H = 250;
const L = 34;
const R = 12;
const TOP = 34;
const BOTTOM = 30;

/** 날마다 구글 검색에 나온 횟수 한 줄. 무엇을 한 날인지 세로줄로 표시한다 — 그 뒤로 오르는지 눈으로 잇게. */
export default function SearchChart({ days, marks, today }: { days: Day[]; marks: { on: string; name: string }[]; today: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(900);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const first = Date.parse(days[0].day);
  // 구글 숫자는 사흘 늦다 — 오늘까지 자리를 남겨 방금 한 일도 보이게
  const span = Math.max(1, (Date.parse(today) - first) / 86_400_000);
  const top = nice(Math.max(4, ...days.map((d) => d.impressions)));
  const x = (day: string) => L + ((Date.parse(day) - first) / 86_400_000 / span) * (w - L - R);
  const y = (v: number) => TOP + (1 - v / top) * (H - TOP - BOTTOM);
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${x(d.day).toFixed(1)} ${y(d.impressions).toFixed(1)}`).join('');
  const last = days[days.length - 1];
  const half = days[days.length - 28].day;
  const seen = marks.filter((m) => m.on >= days[0].day && m.on <= today);
  const d = at === null ? null : days[at];

  function find(clientX: number) {
    const r = box.current!.getBoundingClientRect();
    const k = Math.round(((clientX - r.left - L) / (w - L - R)) * span);
    setAt(Math.min(days.length - 1, Math.max(0, k)));
  }

  return (
    <div
      ref={box}
      className="plot"
      tabIndex={0}
      role="group"
      aria-label={`날마다 구글 검색에 나온 횟수. ${md(days[0].day)}부터 ${md(last.day)}까지. 왼쪽 오른쪽 화살표로 하루씩 볼 수 있어요.`}
      onPointerMove={(e) => find(e.clientX)}
      onPointerDown={(e) => find(e.clientX)}
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={(e) => {
        const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        if (!by) return;
        e.preventDefault();
        setAt((v) => Math.min(days.length - 1, Math.max(0, (v ?? days.length - 1) + by)));
      }}
    >
      <svg width={w} height={H} aria-hidden>
        <rect x={x(half)} y={TOP - 10} width={x(last.day) - x(half)} height={H - TOP - BOTTOM + 10} fill="#0a5a9c" opacity="0.06" />
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="#c5d3de" strokeWidth="1" />
            <text x={L - 8} y={y(v) + 5} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {seen.map((m, i) => {
          const mx = x(m.on);
          const end = mx > w * 0.6;
          return (
            <g key={m.on}>
              <line x1={mx} x2={mx} y1={TOP - 10} y2={H - BOTTOM} stroke="#06182b" strokeWidth="1.5" />
              {/* 이름은 마지막 것만 — 나머지는 짚으면 나온다 */}
              {i === seen.length - 1 && (
                <text className="mark" x={mx} y={TOP - 17} textAnchor={end ? 'end' : 'start'}>
                  {md(m.on)}, {m.name}
                </text>
              )}
            </g>
          );
        })}
        <path d={line} fill="none" stroke="#0a5a9c" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {!d && <circle cx={x(last.day)} cy={y(last.impressions)} r="5" fill="#0a5a9c" stroke="#f5f9fc" strokeWidth="2" />}
        {d && (
          <>
            <line x1={x(d.day)} x2={x(d.day)} y1={TOP - 10} y2={H - BOTTOM} stroke="#3d5265" strokeWidth="1" />
            <circle cx={x(d.day)} cy={y(d.impressions)} r="5.5" fill="#0a5a9c" stroke="#f5f9fc" strokeWidth="2" />
          </>
        )}
        <text x={L} y={H - 8}>
          {md(days[0].day)}
        </text>
        <text x={x(half)} y={H - 8} textAnchor="middle">
          {md(half)}
        </text>
        <text x={w - R} y={H - 8} textAnchor="end">
          오늘
        </text>
      </svg>
      {d && (
        <p className="tip" style={{ left: Math.min(w - 92, Math.max(92, x(d.day))), top: Math.max(0, y(d.impressions) - 84) }} role="status">
          <b>{d.impressions}번 보임</b>
          <span>
            {md(d.day)}
            {d.clicks > 0 && ` · ${d.clicks}번 눌림`}
          </span>
          {seen.filter((m) => m.on === d.day).map((m) => (
            <span key={m.name}>{m.name}</span>
          ))}
        </p>
      )}
    </div>
  );
}
/** 눈금의 꼭대기 — 반으로 나눠도 딱 떨어지게 */
function nice(v: number) {
  for (const n of [4, 6, 10, 20, 30, 40, 60, 80, 100, 200, 300, 400, 600, 800, 1000, 2000, 4000, 6000, 10000]) if (v <= n) return n;
  return Math.ceil(v / 10000) * 10000;
}
