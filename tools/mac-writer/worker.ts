/**
 * 원님 맥의 글 다듬는 자리 — 사이트가 맡긴 글을 받아 Gemini(구독으로 로그인된 agy)에 넘기고 돌려준다.
 * 글만 받고 글만 돌려준다. Gemini 도구는 fence.sb 울타리 안에서만 돈다.
 * 설치·확인·지우기는 install.sh. 기록에는 시간과 결과만 남기고 글은 남기지 않는다.
 */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { JOB_EVENT, REPLY_EVENT, createDesk, lineOf, open, readAgy, seal, type Job, type Reply } from '../../src/lib/mac-line';

const HOME = homedir();
const HERE = process.env.WRITER_HOME ?? __dirname;
const AGY = process.env.WRITER_AGY ?? join(HOME, '.local/bin/agy');
const MODEL = process.env.WRITER_MODEL ?? 'gemini-helium-low';
const WORK = join(HERE, 'work');
/** Gemini 도구에게도 따로 금지한다 — 울타리와 두 겹 */
const NO_TOOLS = JSON.stringify({
  permissions: { allow: [], ask: [], deny: ['command(*)', 'read_file(*)', 'write_file(*)', 'read_url(*)', 'execute_url(*)', 'download_url(*)', 'mcp(*)'] }
});

const say = (...words: unknown[]) => console.log(new Date().toISOString(), ...words);

/** .env.local 에서 필요한 두 값만 읽는다 — 다른 곳에 베껴 두지 않는다 */
function fromEnvFile(name: string): string {
  const m = new RegExp(`^${name}=(.*)$`, 'm').exec(readFileSync(process.env.WRITER_ENV ?? '', 'utf8'));
  return m?.[1].trim().replace(/^(["'])(.*)\1$/, '$2') ?? '';
}

function gemini(prompt: string): Promise<string | null> {
  const args = ['-D', `HOME=${HOME}`, '-D', `AGY=${AGY}`, '-D', `WORK=${WORK}`, '-f', join(HERE, 'fence.sb'), AGY];
  args.push('--no-server', '--sandbox', '--disable-slash-commands', '--settings', NO_TOOLS, '--model', MODEL);
  args.push('--output-format', 'json', '--print-timeout', '40s', '-p', prompt);
  const env = { HOME, USER: process.env.USER, PATH: '/usr/bin:/bin', LANG: 'ko_KR.UTF-8', TMPDIR: process.env.TMPDIR };
  return new Promise((done) => {
    execFile('/usr/bin/sandbox-exec', args, { cwd: WORK, env: env as unknown as NodeJS.ProcessEnv, timeout: 43_000, killSignal: 'SIGKILL', maxBuffer: 4_000_000 }, (err, out, wrong) => {
      const text = readAgy(out);
      if (!text) say('Gemini가 답하지 못함', err?.message.split('\n')[0].slice(0, 80) ?? '', wrong.slice(0, 200).replace(/\s+/g, ' '));
      done(text);
    });
  });
}

/** 켜져 있는지, 울타리가 막는지 볼 때 — node worker.cjs --try "글" */
if (process.argv[2] === '--try') {
  void gemini(process.argv[3] ?? '').then((text) => {
    console.log(text ?? '(답 없음)');
    process.exit(text ? 0 : 1);
  });
} else {
  const secret = fromEnvFile('SUPABASE_SERVICE_ROLE_KEY');
  const { topic, key } = lineOf(secret);
  const db = createClient(fromEnvFile('SUPABASE_URL'), secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const desk = createDesk();
  const line = db.channel(topic, { config: { broadcast: { self: false } } });
  const reply = (r: Reply) => line.send({ type: 'broadcast', event: REPLY_EVENT, payload: { letter: seal(key, r) } });
  let turn: Promise<unknown> = Promise.resolve();
  let joinedAt = Date.now();

  line
    .on('broadcast', { event: JOB_EVENT }, ({ payload }) => {
      const job = open(key, payload?.letter) as Job | null;
      const verdict = desk.take(job, Date.now());
      if (!job || verdict === 'no') return;
      if (verdict === 'again') return void reply({ id: job.id, got: true });
      if (verdict === 'full') {
        say('너무 잦아 받지 않음');
        return void reply({ id: job.id, fail: 'full' });
      }
      void reply({ id: job.id, got: true });
      // 한 번에 하나씩
      turn = turn.then(async () => {
        const from = Date.now();
        const text = await gemini(job.prompt);
        say(text ? '다듬음' : '못 다듬음', `${((Date.now() - from) / 1000).toFixed(1)}초`);
        await reply(text ? { id: job.id, text } : { id: job.id, fail: 'gemini' });
      });
    })
    .subscribe((state) => say('연결', state));

  // 연결이 1분 반 넘게 끊겨 있으면 스스로 꺼진다 — launchd 가 새로 켠다
  setInterval(() => {
    if (line.state === 'joined') joinedAt = Date.now();
    else if (Date.now() - joinedAt > 90_000) {
      say('연결이 돌아오지 않아 다시 켬');
      process.exit(1);
    }
  }, 15_000);
}
