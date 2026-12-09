import type { GalleryLayout } from "@/lib/types";

export const LAYOUTS: { value: GalleryLayout; label: string; hint: string }[] = [
  { value: "single", label: "Đơn", hint: "Ảnh lớn, tỉ lệ gốc" },
  { value: "carousel", label: "Carousel", hint: "Vuốt ngang như Instagram" },
  { value: "grid", label: "Lưới", hint: "Lưới vuông 3 cột" },
  { value: "duo", label: "Đôi", hint: "Hai ảnh dọc 4:5" },
  { value: "mosaic", label: "Mosaic", hint: "Một lớn, nhiều nhỏ" },
];

export function suggestLayout(count: number): GalleryLayout {
  if (count <= 1) return "single";
  if (count === 2) return "duo";
  if (count === 3) return "mosaic";
  return "carousel";
}

export function LayoutIcon({ layout, className }: { layout: GalleryLayout; className?: string }) {
  const c = "currentColor";
  const common = { width: 22, height: 22, viewBox: "0 0 22 22", className, fill: "none" };
  switch (layout) {
    case "single":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="16" height="16" rx="2" fill={c} />
        </svg>
      );
    case "carousel":
      return (
        <svg {...common}>
          <rect x="5" y="3" width="12" height="14" rx="2" fill={c} />
          <rect x="1" y="5" width="2.5" height="10" rx="1" fill={c} opacity=".45" />
          <rect x="18.5" y="5" width="2.5" height="10" rx="1" fill={c} opacity=".45" />
          <circle cx="9" cy="19.5" r="1" fill={c} />
          <circle cx="11" cy="19.5" r="1" fill={c} opacity=".45" />
          <circle cx="13" cy="19.5" r="1" fill={c} opacity=".45" />
        </svg>
      );
    case "grid":
      return (
        <svg {...common}>
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((col) => (
              <rect key={`${r}${col}`} x={2 + col * 6.3} y={2 + r * 6.3} width="5.4" height="5.4" rx="1" fill={c} />
            )),
          )}
        </svg>
      );
    case "duo":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="8.5" height="16" rx="1.5" fill={c} />
          <rect x="11.5" y="3" width="8.5" height="16" rx="1.5" fill={c} />
        </svg>
      );
    case "mosaic":
      return (
        <svg {...common}>
          <rect x="2" y="2" width="11.5" height="11.5" rx="1.5" fill={c} />
          <rect x="14.5" y="2" width="5.5" height="5.5" rx="1" fill={c} />
          <rect x="14.5" y="8" width="5.5" height="5.5" rx="1" fill={c} />
          <rect x="2" y="14.5" width="5.5" height="5.5" rx="1" fill={c} />
          <rect x="8.2" y="14.5" width="5.5" height="5.5" rx="1" fill={c} />
          <rect x="14.5" y="14.5" width="5.5" height="5.5" rx="1" fill={c} />
        </svg>
      );
  }
}
