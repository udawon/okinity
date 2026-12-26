import Reading from '@/components/Reading';

export type TourFact = { label: string; value: string };

/** 요약 계기판 — 소요 시간·출발·나이·인원. 값이 있는 것만 받는다(빈 칸은 호출부에서 제외). */
export default function TourFacts({ facts }: { facts: TourFact[] }) {
  if (!facts.length) return null;
  return (
    <dl className="facts" data-panel>
      {facts.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>
            <Reading value={f.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
