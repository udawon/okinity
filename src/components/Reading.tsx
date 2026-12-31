import { splitReading } from '@/lib/reading';

/** 계기판 숫자 — 숫자는 크게, 단위는 작게. 숫자가 없는 값(가격 문의 등)은 굵은 글씨로. */
export default function Reading({ value, className = '' }: { value: string; className?: string }) {
  const parts = splitReading(value);
  if (!parts.some((p) => p.kind === 'num')) return <span className={`ask ${className}`}>{value}</span>;
  return (
    <span className={`num ${className}`}>
      {parts.map((p, i) =>
        p.kind === 'num' ? (
          <span key={i}>{p.value}</span>
        ) : (
          <small key={i} className={i === 0 ? 'pre' : undefined}>
            {p.value}
          </small>
        )
      )}
    </span>
  );
}
