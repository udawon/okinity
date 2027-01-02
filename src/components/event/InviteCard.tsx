import { periodText, type SeaEvent } from '@/lib/events';
import { cdnMedia } from '@/lib/media';
import Photo from '@/components/Photo';
import './invite.css';

/** 초대장 한 장의 내용 — 혜택이 가장 크고, 그다음이 이름과 기간. 손님 화면과 어드민 미리보기가 함께 쓴다. */
export default function InviteCard({ event }: { event: Pick<SeaEvent, 'title' | 'benefit' | 'photo' | 'from' | 'to'> }) {
  return (
    <>
      {event.photo && <Photo src={cdnMedia(event.photo)} alt="" sizes="(max-width: 860px) 44vw, 250px" decoding="async" />}
      <span className="tx">
        <small>{event.title}</small>
        <b>{event.benefit}</b>
        <small>{periodText(event.from, event.to)}</small>
      </span>
    </>
  );
}
