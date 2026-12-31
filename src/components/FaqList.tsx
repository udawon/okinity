'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import Icon from '@/components/tour/icons';

export type FaqRow = { ask: string; answer: string; groups: string[]; tours: { slug: string; name: string }[] };

/** 자주 묻는 질문 모음 — 하고 싶은 것을 고르면 그 물음만 남는다. 답은 접혀 있어도 글 속에 있어 AI가 읽는다. */
export default function FaqList({ rows, groups }: { rows: FaqRow[]; groups: { id: string; title: string }[] }) {
  const [group, setGroup] = useState('');
  return (
    <>
      {groups.length > 1 && (
        <div className="chips faq-chips" data-panel>
          {[{ id: '', title: '모두' }, ...groups].map((g) => (
            <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
              {g.title}
            </button>
          ))}
        </div>
      )}
      <div className="rules" data-panel data-edit="go:faq">
        {rows.map((q) => (
          <details key={q.ask} className="group" hidden={Boolean(group) && !q.groups.includes(group)}>
            <summary>
              <h2 className="user-text">{q.ask}</h2>
              <Icon name="chevron" className="h-6 w-6 shrink-0 transition-transform group-open:rotate-180" strokeWidth={2.6} />
            </summary>
            <div className="in">
              <p className="user-text whitespace-pre-line text-[17px] leading-[1.8]">{q.answer}</p>
              {q.tours.length > 0 && (
                <p className="faq-tours">
                  {q.tours.map((t) => (
                    <Link key={t.slug} href={`/tours/${t.slug}`}>
                      {t.name}
                    </Link>
                  ))}
                </p>
              )}
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
