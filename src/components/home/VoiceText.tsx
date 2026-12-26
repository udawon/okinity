'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

/** 후기 글 — 길면 몇 줄만 보이고 "더 보기". 글은 고치지 않고 그대로(구글 정책). */
export default function VoiceText({ text }: { text: string }) {
  const t = useTranslations('ocean');
  const ref = useRef<HTMLQuoteElement>(null);
  const [all, setAll] = useState(false);
  const [long, setLong] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || all) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 4);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [all, text]);

  return (
    <>
      <blockquote ref={ref} className={`q ${all ? '' : 'cut'}`}>
        {text}
      </blockquote>
      {(long || all) && (
        <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? t('readLess') : t('readMore')}
        </button>
      )}
    </>
  );
}
