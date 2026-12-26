import type { TourStep } from '@/lib/tour-body';

/** 진행 순서 — 다이브 플랜처럼 큰 번호 + 단계명 + 걸리는 시간. 넓은 화면은 옆으로, 휴대폰은 아래로 이어진다. */
export default function TourSteps({ steps }: { steps: TourStep[] }) {
  if (!steps.length) return null;
  return (
    <ol className="steps" data-panel>
      {steps.map((s, i) => (
        <li key={`${i}-${s.name}`}>
          <span className="num" aria-hidden>
            {i + 1}
          </span>
          <b>{s.name}</b>
          {s.time && <span className="time">{s.time}</span>}
        </li>
      ))}
    </ol>
  );
}
