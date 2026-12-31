import type { ReactNode } from 'react';
import { aiEye, type EyeId } from '@/lib/ai-eye';

/** AI 눈 — 이 글만 읽은 AI가 찾은 것과 못 찾은 것. 못 찾은 것이 먼저다. */
export default function AiEye({ text, looks, children }: { text: string; looks: EyeId[]; children?: ReactNode }) {
  const items = aiEye(text, looks);
  const missing = items.filter((i) => !i.found);
  return (
    <section className="eye" aria-live="polite">
      <h3>{missing.length ? `AI가 여기서 못 찾는 것 ${missing.length}가지` : 'AI가 다 찾을 수 있어요'}</h3>
      <ul>
        {missing.map((i) => (
          <li key={i.id} className="no">
            <b>{i.label}</b>
            <span>{i.missing}</span>
          </li>
        ))}
        {items
          .filter((i) => i.found)
          .map((i) => (
            <li key={i.id} className="yes">
              <b>{i.label}</b>
              <span>“{i.found}”</span>
            </li>
          ))}
      </ul>
      {children}
    </section>
  );
}
