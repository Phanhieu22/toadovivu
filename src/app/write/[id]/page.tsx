import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import type { Post } from "@/lib/types";
import { PostEditor } from "@/components/editor/post-editor";
import { EditorSkeleton } from "@/components/editor/editor-skeleton";

export const metadata = { title: "Chỉnh sửa bài · Vivu" };

export default function EditPage({ params }: PageProps<"/write/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditPost params={params} />
    </Suspense>
  );
}

async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect(`/login?next=/write/${id}`);

  const { data: post } = await supabase
    .from("posts")
    .select("*, author:profiles!posts_author_id_fkey(full_name, avatar_url)")
    .eq("id", id)
    .maybeSingle<Post>();

  const isAdmin = profile?.role === "admin";
  if (!post || (post.author_id !== user.id && !isAdmin)) notFound();

  return (
    <PostEditor
      key={post.id}
      userId={user.id}
      isAdmin={isAdmin}
      initial={post}
      author={post.author ?? { full_name: null, avatar_url: null }}
    />
  );
}
