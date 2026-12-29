import { type NextRequest } from 'next/server';
import { ADMIN_COOKIE, verifySession } from '@/lib/admin-auth';
import { practiceMode } from '@/lib/practice-mode';
import { getPracticeFile, putPracticeFile, PRACTICE_FILE_MAX } from '@/lib/practice';

/** 연습판에서 올린 사진 — 실제 저장소 대신 여기 잠깐 둔다. 본 사이트에서는 언제나 404. */
const NAME = /^[a-z0-9-]+\.(webp|jpe?g|png|gif|mp4|webm|mov)$/;
const TYPES = /^(image\/(webp|jpeg|png|gif)|video\/(mp4|webm|quicktime))$/;
const none = () => new Response('Not found', { status: 404 });

type Ctx = { params: Promise<{ name: string }> };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { name } = await params;
  if (!practiceMode() || !NAME.test(name)) return none();
  if (!(await verifySession(req.cookies.get(ADMIN_COOKIE)?.value))) return new Response('unauthorized', { status: 401 });
  const type = req.headers.get('content-type') ?? '';
  if (!TYPES.test(type)) return new Response('unsupported', { status: 415 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length || bytes.length > PRACTICE_FILE_MAX) return new Response('too large', { status: 413 });
  await putPracticeFile(name, type, bytes);
  return Response.json({ ok: true });
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { name } = await params;
  if (!practiceMode() || !NAME.test(name)) return none();
  const file = await getPracticeFile(name);
  if (!file) return none();
  return new Response(new Uint8Array(file.bytes), {
    headers: { 'Content-Type': file.type, 'Cache-Control': 'private, max-age=86400' }
  });
}
