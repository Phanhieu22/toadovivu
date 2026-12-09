import type { Post } from "./types";

/**
 * Bài viết mẫu minh hoạ các bố cục ảnh kiểu Instagram (Carousel, Mosaic, Duo, Grid, Single)
 * Hiển thị khi hệ thống chưa có bài viết thật nào được duyệt.
 */
export const SAMPLE_POSTS: Post[] = [
  {
    id: "sample-1",
    author_id: "sample-author-1",
    title: "Sáng sương mù ở Cầu Đất & chiếc tiệm cà phê gỗ nhìn thẳng xuống thung lũng mây",
    slug: "sang-suong-mu-o-cau-dat-da-lat",
    excerpt:
      "5 giờ sáng rời trung tâm Đà Lạt, chạy dọc cung đường thông ướt sương để kịp đón biển mây tràn qua đồi chè trăm tuổi và nhấp ngụm Arabica nóng hổi.",
    cover_url: "https://images.unsplash.com/photo-1528127269322-539801943592?w=1600&q=80",
    category: "travel",
    province: "Lâm Đồng",
    place_name: "Đồi chè Cầu Đất",
    address: "Thôn Cầu Đất, Xã Xuân Trường, Đà Lạt",
    status: "published",
    reject_reason: null,
    created_at: "2026-11-20T06:00:00Z",
    updated_at: "2026-11-20T06:00:00Z",
    submitted_at: "2026-11-20T06:00:00Z",
    published_at: "2026-11-20T08:30:00Z",
    author: {
      full_name: "Minh Khuê",
      avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
    },
    content: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Nếu phải chọn một khoảnh khắc khiến mình muốn quay lại cao nguyên Lâm Đồng thêm mười lần nữa, đó chắc chắn là 5 giờ 30 sáng trên đèo hướng về Xuân Trường. Nhiệt độ ngoài trời chỉ khoảng 13 độ C, mặt đường còn ướt đẫm sương đêm và mùi nhựa thông thơm ngai ngái.",
            },
          ],
        },
        {
          type: "gallery",
          attrs: {
            layout: "carousel",
            caption: "Vuốt ngang để xem trọn khoảnh khắc biển mây chuyển màu từ 5h30 đến 7h sáng (Bố cục Carousel)",
            images: [
              {
                id: "s1-1",
                src: "https://images.unsplash.com/photo-1528127269322-539801943592?w=1400&q=80",
                alt: "Sương sớm cao nguyên",
              },
              {
                id: "s1-2",
                src: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1400&q=80",
                alt: "Thung lũng ánh bình minh",
              },
              {
                id: "s1-3",
                src: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1400&q=80",
                alt: "Biển mây buổi sớm",
              },
              {
                id: "s1-4",
                src: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1400&q=80",
                alt: "Ly cà phê nóng buổi sáng",
              },
            ],
          },
        },
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Góc máy đẹp nhất và thời điểm vàng cho dân nhiếp ảnh" }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Đừng dừng ở cổng chính nơi đông khách check-in. Hãy đi sâu thêm khoảng 800 mét về phía sườn đồi hướng Đông Nam. Tiêu cự ",
            },
            { type: "text", marks: [{ type: "bold" }], text: "70-200mm" },
            {
              type: "text",
              text: " sẽ giúp bạn nén các lớp đồi chè xếp chồng lên nhau cùng những tua-bin gió trắng muốt phía chân trời.",
            },
          ],
        },
        {
          type: "blockquote",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Ánh sáng xiên của 30 phút đầu tiên sau bình minh biến từng luống chè xanh thẫm thành những dải lụa ánh vàng.",
                },
              ],
            },
          ],
        },
        {
          type: "gallery",
          attrs: {
            layout: "mosaic",
            caption: "Tổ hợp góc rộng và cận cảnh lá chè đọng sương (Bố cục Mosaic)",
            images: [
              {
                id: "s1-5",
                src: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1200&q=80",
              },
              {
                id: "s1-6",
                src: "https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=900&q=80",
              },
              {
                id: "s1-7",
                src: "https://images.unsplash.com/photo-1511920170033-f8396924c348?w=900&q=80",
              },
            ],
          },
        },
      ],
    },
  },
  {
    id: "sample-2",
    author_id: "sample-author-2",
    title: "Một chiều lang thang phố cổ Hà Nội: từ bát phở bò gầu giòn tới ly cà phê trứng ngõ nhỏ",
    slug: "mot-chieu-am-thuc-pho-co-ha-noi",
    excerpt:
      "Hành trình ăn sập 4 con phố cổ chỉ bằng đôi chân và chiếc máy ảnh 35mm: nước dùng trong veo ngọt xương, quẩy nóng giòn và lớp kem trứng béo ngậy.",
    cover_url: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=1600&q=80",
    category: "food",
    province: "Hà Nội",
    place_name: "Phố Hàng Điếu & Đinh Tiên Hoàng",
    address: "Quận Hoàn Kiếm, Hà Nội",
    status: "published",
    reject_reason: null,
    created_at: "2026-11-24T10:00:00Z",
    updated_at: "2026-11-24T10:00:00Z",
    submitted_at: "2026-11-24T10:00:00Z",
    published_at: "2026-11-24T14:15:00Z",
    author: {
      full_name: "Hoàng Nam",
      avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&q=80",
    },
    content: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Ẩm thực Hà Nội đẹp nhất khi bạn không vội. Ngồi trên chiếc ghế nhựa thấp nơi vỉa hè Hàng Điếu, nhìn làn khói bốc lên từ nồi nước dùng ninh xương suốt 12 tiếng quyện với nắng chiều xiên qua tán sấu già — tự nhiên thấy mọi bức ảnh đều có hồn.",
            },
          ],
        },
        {
          type: "gallery",
          attrs: {
            layout: "duo",
            caption: "Phở bò gầu giòn nóng hổi & góc bếp đỏ lửa quen thuộc (Bố cục Đôi 4:5)",
            images: [
              {
                id: "s2-1",
                src: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=1200&q=80",
              },
              {
                id: "s2-2",
                src: "https://images.unsplash.com/photo-1555126634-323283e090fa?w=1200&q=80",
              },
            ],
          },
        },
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Thực đơn 3 điểm dừng chân trong một buổi chiều" }],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", marks: [{ type: "bold" }], text: "15:30 – Phở bò tái gầu:" },
                    { type: "text", text: " Nước trong, vị thanh của thảo quả và gừng nướng, bánh phở mềm mượt." },
                  ],
                },
              ],
            },
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", marks: [{ type: "bold" }], text: "16:45 – Bánh mì sốt vang & nem cuốn:" },
                    { type: "text", text: " Vỏ bánh giòn rụm chấm cùng phần sốt sánh đậm màu gạch." },
                  ],
                },
              ],
            },
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", marks: [{ type: "bold" }], text: "17:30 – Cà phê trứng tầng 2 nhìn ra Hồ Gươm:" },
                    { type: "text", text: " Lớp kem trứng đánh bông mịn như tiramisu phủ trên nền Robusta đậm." },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: "gallery",
          attrs: {
            layout: "grid",
            caption: "6 khung hình vuông như feed Instagram ghi lại trọn hương vị phố cổ (Bố cục Lưới 3×3)",
            images: [
              { id: "s2-3", src: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&q=80" },
              { id: "s2-4", src: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=900&q=80" },
              { id: "s2-5", src: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&q=80" },
              { id: "s2-6", src: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=900&q=80" },
              { id: "s2-7", src: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=80" },
              { id: "s2-8", src: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=900&q=80" },
            ],
          },
        },
      ],
    },
  },
  {
    id: "sample-3",
    author_id: "sample-author-3",
    title: "Bán đảo Sơn Trà mùa cỏ lau & cung đường biển đẹp nhất Đà Nẵng từ góc nhìn 50mm",
    slug: "ban-dao-son-tra-cung-duong-bien-da-nang",
    excerpt:
      "Một bên là vách núi rừng nguyên sinh xanh thẫm, một bên là mặt biển xanh ngọc bích trải dài tới tận chân trời.",
    cover_url: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1600&q=80",
    category: "travel",
    province: "Đà Nẵng",
    place_name: "Bán đảo Sơn Trà",
    address: "Phường Thọ Quang, Sơn Trà, Đà Nẵng",
    status: "published",
    reject_reason: null,
    created_at: "2026-11-28T09:00:00Z",
    updated_at: "2026-11-28T09:00:00Z",
    submitted_at: "2026-11-28T09:00:00Z",
    published_at: "2026-11-28T11:00:00Z",
    author: {
      full_name: "Thảo Vy",
      avatar_url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&q=80",
    },
    content: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Chạy xe lên hướng Cây Đa Ngàn Năm vào khoảng 4 giờ chiều là lúc nắng dịu nhất. Mặt biển lấp lánh ánh bạc và cả thành phố Đà Nẵng hiện ra thu nhỏ phía xa sau khúc cua chữ U.",
            },
          ],
        },
        {
          type: "gallery",
          attrs: {
            layout: "single",
            caption: "Khúc cua ôm trọn vịnh biển lúc hoàng hôn buông (Bố cục Đơn)",
            images: [
              {
                id: "s3-1",
                src: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1600&q=80",
                width: 1600,
                height: 1066,
              },
            ],
          },
        },
      ],
    },
  },
  {
    id: "sample-4",
    author_id: "sample-author-1",
    title: "Bún bò Huế gánh đầu hẻm Kim Long & mâm bánh bèo nậm lọc nóng hổi bên sông Hương",
    slug: "bun-bo-hue-va-banh-beo-kim-long",
    excerpt:
      "Vị mắm ruốc thơm nồng nhưng thanh, ớt chưng cay tê đầu lưỡi và chén bánh bèo chén mỏng tang rắc tôm chấy vàng ươm.",
    cover_url: "https://images.unsplash.com/photo-1547592180-85f173990554?w=1600&q=80",
    category: "food",
    province: "Huế",
    place_name: "Phường Kim Long",
    address: "Kim Long, Thành phố Huế",
    status: "published",
    reject_reason: null,
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
    submitted_at: "2026-12-01T08:00:00Z",
    published_at: "2026-12-01T10:00:00Z",
    author: {
      full_name: "Minh Khuê",
      avatar_url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
    },
    content: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Ở Huế, những quán ngon nhất thường chẳng có biển hiệu cầu kỳ. Chỉ vài chiếc bàn gỗ thấp dưới giàn hoa giấy ở Kim Long cũng đủ giữ chân thực khách suốt ba mươi năm.",
            },
          ],
        },
        {
          type: "gallery",
          attrs: {
            layout: "duo",
            caption: "Màu sắc ấm nóng đặc trưng của ẩm thực cố đô",
            images: [
              { id: "s4-1", src: "https://images.unsplash.com/photo-1547592180-85f173990554?w=1200&q=80" },
              { id: "s4-2", src: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=1200&q=80" },
            ],
          },
        },
      ],
    },
  },
];
