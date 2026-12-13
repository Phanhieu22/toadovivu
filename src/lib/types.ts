export type Role = "client" | "admin";
export type PostStatus = "draft" | "pending" | "published" | "rejected";
export type Category = "food" | "travel";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: Role;
}

export interface ManagedUser {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: Role;
  google_id: string | null;
  created_at: string;
  last_login_at: string | null;
  is_env_admin: boolean;
  total_posts: number;
  published_posts: number;
}

export type GalleryLayout = "single" | "carousel" | "grid" | "duo" | "mosaic";

export interface GalleryImage {
  id: string;
  src: string;
  alt?: string;
  width?: number;
  height?: number;
}

/** Tiptap JSON node (đơn giản hoá) */
export interface DocNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export interface Post {
  id: string;
  author_id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_url: string | null;
  category: Category;
  province: string | null;
  place_name: string | null;
  address: string | null;
  content: DocNode;
  status: PostStatus;
  reject_reason: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  published_at: string | null;
  author?: Pick<Profile, "full_name" | "avatar_url"> | null;
}

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "Ăn uống",
  travel: "Du lịch",
};

export const STATUS_LABEL: Record<PostStatus, string> = {
  draft: "Bản nháp",
  pending: "Chờ duyệt",
  published: "Đã đăng",
  rejected: "Bị từ chối",
};

export type FeedbackTopic = "general" | "feature" | "content" | "bug" | "other";
export type FeedbackStatus = "unread" | "read";

export interface Feedback {
  id: string;
  user_id: string | null;
  sender_name: string | null;
  sender_email: string | null;
  topic: FeedbackTopic;
  rating: number | null;
  message: string;
  status: FeedbackStatus;
  created_at: string;
  read_at: string | null;
  user?: Pick<Profile, "full_name" | "avatar_url" | "email" | "role"> | null;
}

export const FEEDBACK_TOPIC_LABEL: Record<FeedbackTopic, string> = {
  general: "Góp ý chung",
  feature: "Giao diện & Tính năng",
  content: "Nội dung & Bài review",
  bug: "Báo lỗi kỹ thuật",
  other: "Khác",
};
