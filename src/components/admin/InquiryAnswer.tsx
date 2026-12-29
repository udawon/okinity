'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { updateInquiryStatus } from '@/app/admin/actions';
import type { InquiryStatus } from '@/lib/inquiries/types';

/** 연락처가 전화번호면 바로 걸고, 아니면(카카오톡·라인 이름) 복사한다. */
function phoneOf(contact: string): string | null {
  const digits = contact.replace(/[^\d+]/g, '');
  return /^\+?\d{9,14}$/.test(digits) && !/[a-z가-힣]/i.test(contact) ? digits : null;
}

/** 첫 화면의 큰 단추 — 손님에게 연락하고, 확정으로 바꾼다. */
export default function InquiryAnswer({ id, name, contact }: { id: string; name: string; contact: string }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const phone = phoneOf(contact);

  const change = (status: InquiryStatus) =>
    start(async () => {
      setFailed(false);
      try {
        await updateInquiryStatus(id, status);
      } catch {
        setFailed(true);
      }
    });

  return (
    <>
      <div className="do">
        <button type="button" className="act" disabled={pending} onClick={() => window.confirm(`${name} 님의 예약을 확정할까요?`) && change('confirmed')}>
          {pending ? '바꾸는 중…' : '확정하기'}
        </button>
        {phone ? (
          <a className="act2" href={`tel:${phone}`}>
            {contact} 전화
          </a>
        ) : (
          <button
            type="button"
            className="act2"
            onClick={() =>
              navigator.clipboard.writeText(contact).then(
                () => setCopied(true),
                () => setCopied(false)
              )
            }
          >
            {copied ? '복사했어요' : `${contact} 복사`}
          </button>
        )}
        <button
          type="button"
          className="act2 quiet"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`${name} 님의 문의를 취소로 바꿀까요?`)) change('canceled');
          }}
        >
          취소하기
        </button>
        <Link className="act2 quiet list" href="/admin/reservations">
          예약 목록에서 보기
        </Link>
      </div>
      {failed && (
        <p role="alert" className="bad mt-4 font-extrabold">
          바꾸지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.
        </p>
      )}
    </>
  );
}
