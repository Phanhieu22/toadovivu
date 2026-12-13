import samplePostsJson from "./sample-posts.json";
import type { Post } from "./types";

export interface SamplePost extends Post {
  author_email?: string;
}

/**
 * Bộ 18 bài viết mẫu đa dạng tỉnh/thành, chuyên mục (Ăn uống / Du lịch),
 * đầy đủ 5 bố cục ảnh kiểu Instagram (Carousel, Mosaic, Duo, Grid, Single)
 * cùng các trạng thái (published, pending, rejected, draft) phục vụ kiểm thử toàn diện.
 */
export const SAMPLE_POSTS: SamplePost[] = samplePostsJson as SamplePost[];
