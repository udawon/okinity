import Reading from '@/components/Reading';

/** edit: 어드민 "눌러서 고치기"의 이름표 — 다른 곳에서 고치는 칸에만 */
export type TourFact = { label: string; value: string; edit?: string };

/** 요약 계기판 — 소요 시간·출발·나이·인원. 값이 있는 것만 받는다(빈 칸은 호출부에서 제외). */
export default function TourFacts({ facts }: { facts: TourFact[] }) {
  if (!facts.length) return null;
  return (
    <dl className="facts" data-panel>
      {facts.map((f) => (
        <div key={f.label} data-edit={f.edit}>
          <dt>{f.label}</dt>
          <dd>
            <Reading value={f.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
