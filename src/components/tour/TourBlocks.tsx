import { splitRow, type BodyBlock } from '@/lib/tour-body';
import TourSteps from './TourSteps';
import Icon from './icons';

function ListBlock({ block }: { block: Extract<BodyBlock, { type: 'list' }> }) {
  const Tag = block.ordered ? 'ol' : 'ul';
  return (
    <Tag className="rows" data-panel>
      {block.items.map((item, i) => {
        const row = block.ordered ? null : splitRow(item);
        return (
          <li key={i}>
            {block.ordered && <span className="num n">{i + 1}</span>}
            {row ? (
              <>
                <span className="k">{row.label}</span>
                <span className="v">{row.value}</span>
              </>
            ) : (
              <span className="min-w-0 flex-1 whitespace-pre-line">{item}</span>
            )}
          </li>
        );
      })}
    </Tag>
  );
}

/**
 * 본문 블록 렌더러 — lib/tour-body 가 나눈 블록을 화면 요소로.
 * 문단은 물 위에 그대로, 표·목록·진행 순서·주의는 검은 판에.
 */
export default function TourBlocks({ blocks }: { blocks: BodyBlock[] }) {
  return (
    <div className="grid gap-5">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'paragraph':
            return (
              <p key={i} className="body-text on-water">
                {b.lines.map((l, j) => (
                  <span key={j}>
                    {j > 0 && <br />}
                    {l}
                  </span>
                ))}
              </p>
            );
          case 'list':
            return <ListBlock key={i} block={b} />;
          case 'rows':
            return (
              <div key={i} className="rows" data-panel>
                {b.rows.map((r, j) => (
                  <div key={j}>
                    <span className="k">{r.label}</span>
                    <span className="v">{r.value}</span>
                  </div>
                ))}
              </div>
            );
          case 'steps':
            return <TourSteps key={i} steps={b.steps} />;
          case 'callout':
            return (
              <p key={i} className={b.tone === 'warn' ? 'callout warn' : 'callout'} data-panel>
                <Icon name={b.tone === 'warn' ? 'alert' : 'info'} className="mt-0.5 h-6 w-6 shrink-0" strokeWidth={2.2} />
                <span>{b.text}</span>
              </p>
            );
          case 'subhead':
            return (
              <h3 key={i} className="on-water pt-2 text-[19px] font-extrabold">
                {b.text}
              </h3>
            );
        }
      })}
    </div>
  );
}
