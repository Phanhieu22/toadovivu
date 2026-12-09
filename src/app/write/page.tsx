import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PostEditor } from "@/components/editor/post-editor";
import { EditorSkeleton } from "@/components/editor/editor-skeleton";

export const metadata = { title: "Viết bài · Vivu" };

export default function WritePage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <NewPost />
    </Suspense>
  );
}

async function NewPost() {
  const { user, profile, configured } = await getCurrentUser();
  if (!configured) {
    return (
      <PostEditor
        userId="demo"
        isAdmin={false}
        initial={null}
        author={{ full_name: "Tác giả khách", avatar_url: null }}
        demoMode
      />
    );
  }
  if (!user) redirect("/login?next=/write");
  return (
    <PostEditor
      userId={user.id}
      isAdmin={profile?.role === "admin"}
      initial={null}
      author={{ full_name: profile?.full_name ?? null, avatar_url: profile?.avatar_url ?? null }}
    />
  );
}
