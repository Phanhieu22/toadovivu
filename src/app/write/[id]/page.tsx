import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getPostById } from "@/lib/db";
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
  const { profile } = await getCurrentUser();
  if (!profile) redirect(`/login?next=/write/${id}`);

  const post = await getPostById(id);
  const isAdmin = profile.role === "admin";
  if (!post || (post.author_id !== profile.id && !isAdmin)) notFound();

  return (
    <div className="vivu-chill-reveal">
      <PostEditor
        key={post.id}
        isAdmin={isAdmin}
        initial={post}
        author={post.author ?? { full_name: profile.full_name, avatar_url: profile.avatar_url }}
      />
    </div>
  );
}
