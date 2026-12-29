import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import { parseNoticeItems, sortNotices } from '@/lib/notice';
import AdminShell from '@/components/admin/AdminShell';
import PostList from '@/components/admin/PostList';

export const dynamic = 'force-dynamic';

export default async function AdminNoticePage() {
  const enabled = isSupabaseEnabled();
  const value = enabled ? await getSiteContent(CONTENT_KEYS.notice) : null;
  const posts = sortNotices(parseNoticeItems(value?.items));

  return (
    <AdminShell title="공지">
      <PostList kind="notice" posts={posts} disabled={!enabled} />
    </AdminShell>
  );
}
