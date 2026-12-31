import { askGuide } from '@/lib/faq';
import type { Place, SiteKind } from '@/lib/geo-places';

const KINDS: Record<SiteKind, string> = { booking: '예약 사이트', post: '글·영상', other: '' };

function Row({ place }: { place: Place & { kind?: SiteKind } }) {
  return (
    <li>
      <details className="part">
        <summary>
          <b>{place.name}</b>
          <small>
            {place.kind && KINDS[place.kind] && `${KINDS[place.kind]} · `}
            {place.count}번 · {place.platforms.join(', ')}
          </small>
        </summary>
        <ul className="note list-disc pb-4 pl-5">
          {place.questions.map((q) => (
            <li key={q}>{askGuide(q).ask}</li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/** AI 답에 우리 대신 나온 곳 — 많이 나온 순. 누르면 어떤 물음에서 나왔는지 펼쳐진다. */
export default function PlaceList({
  title,
  note,
  places,
  first,
  empty
}: {
  title: string;
  note?: string;
  places: (Place & { kind?: SiteKind })[];
  /** 처음에 보여 줄 수 */
  first: number;
  empty?: string;
}) {
  const rest = places.slice(first);
  return (
    <section className="max-[860px]:mt-8">
      <h3 className="cap">{title}</h3>
      {places.length ? (
        <ul className="lines places">
          {places.slice(0, first).map((p) => (
            <Row key={p.name} place={p} />
          ))}
        </ul>
      ) : (
        <p className="note mt-2">{empty}</p>
      )}
      {rest.length > 0 && (
        <details className="more-help mt-2">
          <summary>{rest.length}곳 더 보기</summary>
          <ul className="lines places">
            {rest.map((p) => (
              <Row key={p.name} place={p} />
            ))}
          </ul>
        </details>
      )}
      {note && places.length > 0 && <p className="note mt-3">{note}</p>}
    </section>
  );
}
