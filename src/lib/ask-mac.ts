import 'server-only';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { JOB_EVENT, REPLY_EVENT, lineOf, open, seal, type Job, type Reply } from './mac-line';

/** 맥이 받았다는 답을 기다리는 시간 — 넘으면 맥이 쉬는 것으로 본다 */
const GOT_WAIT = 5_000;
const DONE_WAIT = 45_000;

/**
 * 원님 맥의 Gemini(구독)에게 글을 맡기고 답을 기다린다. 맥이 쉬거나 못 하면 null —
 * 화면은 "복사해서 Gemini 열기"로 넘어간다. 맥 쪽 프로그램은 tools/mac-writer.
 */
export async function askMac(prompt: string): Promise<string | null> {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) return null;
  const { topic, key } = lineOf(secret);
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const job: Job = { id: randomUUID(), at: Date.now(), prompt };
  const timers: ReturnType<typeof setTimeout>[] = [];
  try {
    return await new Promise<string | null>((done) => {
      const late = (ms: number) => timers.push(setTimeout(() => done(null), ms));
      const line = db.channel(topic, { config: { broadcast: { self: false } } });
      const send = () => void line.send({ type: 'broadcast', event: JOB_EVENT, payload: { letter: seal(key, job) } });
      let got = false;
      line
        .on('broadcast', { event: REPLY_EVENT }, ({ payload }) => {
          const reply = open(key, payload?.letter) as Reply | null;
          if (reply?.id !== job.id) return;
          if (reply.got && !got) {
            got = true;
            timers.splice(0).forEach(clearTimeout);
            late(DONE_WAIT);
          }
          if (reply.text) done(reply.text);
          else if (reply.fail) done(null);
        })
        .subscribe((state) => {
          if (state === 'SUBSCRIBED' && !got) {
            send();
            timers.push(setTimeout(send, 1_500)); // 첫 부탁이 새었을 때 — 맥은 같은 부탁을 한 번만 한다
          } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') done(null);
        });
      late(GOT_WAIT + 2_000);
    });
  } catch {
    return null;
  } finally {
    timers.forEach(clearTimeout);
    await db.removeAllChannels().catch(() => undefined);
    void db.realtime.disconnect();
  }
}
