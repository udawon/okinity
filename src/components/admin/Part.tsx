'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** 접어 둔 한 구역 — 이름만 보고 고칠 곳을 찾는다. …/content#gallery 로 오면 그 구역이 열린다. */
export default function Part({ id, title, desc, children }: { id: string; title: string; desc: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.location.hash !== `#${id}`) return;
    el.open = true;
    el.scrollIntoView();
  }, [id]);
  return (
    <details id={id} className="part" ref={ref}>
      <summary>
        <b>{title}</b>
        <small>{desc}</small>
      </summary>
      <div>{children}</div>
    </details>
  );
}
