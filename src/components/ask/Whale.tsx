import { useId } from 'react';

/**
 * 오키니티 고래상어 — 로고의 ∞ 모양 물안경을 쓴 안내원(2026-12-31 원님이 고름).
 * hello 인사 · think 찾는 중 · sorry 모를 때. 바다 위에서도 또렷하게 흰 테두리를 그림 안에 그려 둔다
 * (그림자 효과로 두르면 폰에서 매번 다시 칠한다). 안쪽 움직임은 몇 번만 하고 멈춘다.
 */
export type WhaleMood = 'hello' | 'think' | 'sorry';

const INK = '#12314a';
const BACK = '#56b4e6';
const DEEP = '#3a97cf';
const YELLOW = '#ffdf1b';

const BODY = 'M30 116c0-46 38-76 90-76 54 0 96 22 132 46 5 4 5 14 0 18-30 46-76 86-134 86-52 0-88-28-88-74z';
const TAIL = 'M236 84c18-8 30-28 40-58 14 20 15 44 4 66 14 14 20 32 16 54-26-4-46-18-58-42z';
const FIN = 'M158 50c2-22 16-38 40-44-4 20 0 40 14 60z';
const BELLY_FIN = 'M136 176c4 22 20 40 46 46 10 2 16-8 9-16-12-14-17-30-16-50z';
const ARM_UP = 'M56 132C36 132 20 120 10 100 4 88-12 92-11 106c2 32 24 56 58 58z';
const ARM_DOWN = 'M50 152c-20 6-34 20-40 40-2 11 9 16 17 9 12-11 26-17 42-19z';
const WAVE =
  'M20 150c12 8 22 8 33 0 11 8 22 8 33 0 11 7 22 7 33-2 11 6 22 4 32-6 11 4 22 1 31-10 11 2 20-3 28-14 9 0 17-5 24-14';
const STRAP = 'M40 74c30-18 90-22 128-2';
const SNORKEL = 'M158 74V26c0-10-6-15-15-15';
/** 로고의 ∞ */
const LOOP = 'M0 0C8-13 20-18 30-18a18 18 0 0 1 0 36C20 18 8 13 0 0S-20-18-30-18a18 18 0 0 0 0 36C-20 18-8 13 0 0z';
const GOGGLES = 'translate(98 58) rotate(-3) scale(1.02)';
const DOTS: [number, number, number][] = [
  [180, 66, 4], [198, 76, 4], [216, 86, 3.6], [232, 94, 3.2], [172, 84, 4], [190, 94, 4], [208, 103, 3.6], [178, 106, 3.6],
  [44, 96, 3.4], [40, 112, 3.2]
];
const TAIL_DOTS: [number, number][] = [[273, 62], [266, 80], [270, 102], [279, 120]];

const Dots = ({ at }: { at: [number, number, number][] }) => (
  <g fill="#effaff" stroke="none">
    {at.map(([x, y, r]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
    ))}
  </g>
);

const Eye = ({ x, y, look }: { x: number; y: number; look: number }) => (
  <g className="w-eye" stroke="none">
    <ellipse cx={x} cy={y} rx="12.5" ry="15.5" fill={INK} />
    <circle cx={x + 3 + look} cy={y - 6 - look * 3} r="5" fill="#fff" />
    <circle cx={x - 3.5 + look} cy={y + 6 - look * 3} r="2.4" fill="#fff" opacity=".85" />
  </g>
);

export default function Whale({ mood = 'hello', className = '' }: { mood?: WhaleMood; className?: string }) {
  const clip = useId();
  const arm = mood === 'hello' ? ARM_UP : ARM_DOWN;
  const look = mood === 'think' ? 1 : 0;
  return (
    <svg
      viewBox="-30 -18 346 258"
      className={`whale ${className}`}
      data-mood={mood}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {/* 흰 테두리 */}
      <g fill="#fff" stroke="#fff" strokeWidth="17">
        <path className="w-tail" d={TAIL} />
        <path d={FIN} />
        <path className={mood === 'hello' ? 'w-arm' : undefined} d={arm} />
        <path d={BODY} />
        <path d={BELLY_FIN} />
        <path d={STRAP} fill="none" strokeWidth="28" />
        <path d={SNORKEL} fill="none" strokeWidth="27" />
        <path transform={GOGGLES} d={LOOP} strokeWidth="27" />
      </g>
      <g stroke={INK} strokeWidth="5">
        <g className="w-tail">
          <path d={TAIL} fill={DEEP} />
          <Dots at={TAIL_DOTS.map(([x, y]) => [x, y, 3.4])} />
        </g>
        <path d={FIN} fill={DEEP} />
        <path className={mood === 'hello' ? 'w-arm' : undefined} d={arm} fill={BACK} />
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
        <path d={BODY} fill={BACK} stroke="none" />
        <g clipPath={`url(#${clip})`}>
          <path d={`${WAVE}l40 0v120H20z`} fill="#f7fdff" stroke="none" />
          <path d={WAVE} fill="none" stroke={DEEP} strokeWidth="3.5" />
        </g>
        <Dots at={DOTS} />
        <path d={BODY} fill="none" />
        <path d={BELLY_FIN} fill={BACK} />
      </g>
      <g fill="none">
        <path d={STRAP} stroke={INK} strokeWidth="17" />
        <path d={STRAP} stroke={YELLOW} strokeWidth="8" />
        <path d={SNORKEL} stroke={INK} strokeWidth="16" />
        <path d={SNORKEL} stroke={YELLOW} strokeWidth="7" />
        <g transform={GOGGLES}>
          <path d={LOOP} fill="#b4e8fc" stroke={INK} strokeWidth="16" />
          <path d={LOOP} fill="#b4e8fc" stroke={YELLOW} strokeWidth="8" />
          <path d="M-38-3l8-7M-32 4l5-4M22-3l8-7M28 4l5-4" stroke="#fff" strokeWidth="4" />
        </g>
      </g>
      <g fill="#ff9c8f" opacity=".85">
        <ellipse cx="54" cy="140" rx="12" ry="7.5" />
        <ellipse cx="151" cy="137" rx="12" ry="7.5" />
      </g>
      <Eye x={66} y={115} look={look} />
      <Eye x={138} y={113} look={look} />
      {mood === 'hello' && (
        <g stroke={INK} strokeWidth="4">
          <path d="M73 121q29 10 58 0c-1 21-13 29-29 29s-28-8-29-29z" fill="#8d2f3a" />
          <path d="M86 142q16-12 32 0-7 7.5-16 7.5t-16-7.5z" fill="#ff8a86" stroke="none" />
        </g>
      )}
      {mood === 'think' && (
        <>
          <ellipse cx="103" cy="131" rx="7" ry="7.5" fill={INK} />
          <g className="w-bubbles" fill="#e8f8ff" stroke="#5fc6ef" strokeWidth="3">
            <circle cx="16" cy="56" r="6" />
            <circle cx="24" cy="34" r="9" />
            <circle cx="10" cy="8" r="12" />
          </g>
        </>
      )}
      {mood === 'sorry' && (
        <g fill="none" stroke={INK} strokeWidth="4.5">
          <path d="M82 133q10-10 20 0t20 0M52 98q10 0 16-7M152 96q-10-1-16-8" />
          <path d="M12 58c8 11 10 16 10 21a10 10 0 0 1-20 0c0-5 2-10 10-21z" fill="#9fe0ff" strokeWidth="4" />
        </g>
      )}
    </svg>
  );
}
