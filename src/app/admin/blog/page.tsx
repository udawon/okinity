import { getSiteContent, CONTENT_KEYS } from '@/lib/site-content';
import { isSupabaseEnabled } from '@/lib/supabase/server';
import { parseBlogItems, sortByDateDesc } from '@/lib/blog';
import AdminShell from '@/components/admin/AdminShell';
import PostList from '@/components/admin/PostList';

export const dynamic = 'force-dynamic';

export default async function AdminBlogPage() {
  const enabled = isSupabaseEnabled();
  const value = enabled ? await getSiteContent(CONTENT_KEYS.blog) : null;
  const posts = sortByDateDesc(parseBlogItems(value?.items));

  return (
    <AdminShell title="올린 글">
      <PostList kind="blog" posts={posts} disabled={!enabled} />
    </AdminShell>
  );
}
