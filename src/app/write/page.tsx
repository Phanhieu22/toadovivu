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
  const { profile } = await getCurrentUser();
  if (!profile) redirect("/login?next=/write");

  return (
    <div className="vivu-chill-reveal">
      <PostEditor
        isAdmin={profile.role === "admin"}
        initial={null}
        author={{ full_name: profile.full_name, avatar_url: profile.avatar_url }}
      />
    </div>
  );
}
