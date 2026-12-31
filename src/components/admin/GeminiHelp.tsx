'use client';

import { useState } from 'react';
import { GEMINI_URL } from '@/lib/polish';

/** 누른 그 자리에서 바로 복사한다 — 새 창이 먼저 뜨면 브라우저가 복사를 막는다. */
function copyNow(text: string): boolean {
  const box = document.createElement('textarea');
  box.value = text;
  box.readOnly = true;
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(box);
  box.select();
  box.setSelectionRange(0, text.length);
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

/**
 * Gemini로 다듬기 — 누르면 원님 맥의 Gemini가 다듬어 준다(onAuto). 맥이 쉬면 글을 복사해 각자의 Gemini를 열고, 나온 글을 가져와 넣는다.
 * asked: Gemini에 다녀오는 중인지. 폰이 그 사이 이 화면을 닫을 수 있어서 부모가 기억한다.
 */
export default function GeminiHelp({
  label,
  prompt,
  waiting,
  onAuto,
  asked,
  onAsk,
  onReply,
  disabled
}: {
  label: string;
  prompt: string;
  /** 맥이 다듬는 중 */
  waiting: boolean;
  /** 맥에게 맡긴다. 못 했으면 false */
  onAuto: () => Promise<boolean>;
  asked: boolean;
  onAsk: () => void;
  onReply: (reply: string) => void;
  disabled?: boolean;
}) {
  /** 브라우저가 복사나 붙여 넣기를 막으면 손으로 하게 칸을 연다 */
  /** 맥이 쉬고 있었다 — 손으로 하는 길을 연다 */
  const [off, setOff] = useState(false);
  const [byHand, setByHand] = useState<'' | 'copy' | 'paste'>('');

  const open = () => {
    if (copyNow(prompt)) setByHand('');
    else if (navigator.clipboard) navigator.clipboard.writeText(prompt).then(() => setByHand(''), () => setByHand('copy'));
    else setByHand('copy');
    onAsk();
  };
  async function take() {
    try {
      const reply = await navigator.clipboard.readText();
      setByHand('');
      onReply(reply);
    } catch {
      setByHand('paste');
    }
  }

  const link = (text: string, quiet: boolean) => (
    <a className={quiet ? 'act2 quiet' : 'act2'} href={GEMINI_URL} target="_blank" rel="noreferrer" onClick={open} aria-disabled={disabled || undefined}>
      {text}
    </a>
  );

  if (!asked)
    return (
      <div className="mt-4">
        {off ? (
          <>
            <p className="note mb-3" role="status">
              지금은 자동으로 다듬지 못했어요. 누르면 글이 복사되고 Gemini가 열려요. 붙여 넣고 보내세요.
            </p>
            {link('복사하고 Gemini 열기', false)}
          </>
        ) : (
          <button type="button" className="act2" aria-busy={waiting} disabled={disabled && !waiting} onClick={async () => !waiting && setOff(!(await onAuto()))}>
            {waiting ? 'Gemini가 쓰는 중… 10초쯤 걸려요' : label}
          </button>
        )}
      </div>
    );

  return (
    <div className="mt-4 border-l-4 border-brand pl-4">
      <p role="status">
        <b>Gemini에서 나온 글을 복사해 오세요.</b>
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="act2" onClick={take}>
          복사해 온 글 넣기
        </button>
        {link('Gemini 다시 열기', true)}
      </div>
      {byHand === 'copy' && (
        <label className="note mt-4 block">
          글이 복사되지 않았어요. 아래 글을 길게 눌러 모두 복사하세요.
          <textarea className="box" rows={5} readOnly value={prompt} onFocus={(e) => e.target.select()} />
        </label>
      )}
      {byHand === 'paste' && (
        <label className="note mt-4 block">
          여기를 길게 눌러 붙여 넣으세요.
          <textarea
            className="box"
            rows={4}
            defaultValue=""
            onChange={(e) => {
              if (!e.target.value.trim()) return;
              onReply(e.target.value);
              e.target.value = '';
            }}
          />
        </label>
      )}
    </div>
  );
}
