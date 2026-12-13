"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ScooterSvg } from "@/components/ui/scooter-loader";

export const VIVU_NAV_START_EVENT = "vivu:nav-start";
const HEADER_RIDE_MS = 1450;

export function triggerNavigationScooter() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(VIVU_NAV_START_EVENT));
  }
}

export function NavigationScooterBar() {
  const pathname = usePathname();
  const [rideId, setRideId] = useState(0);

  useEffect(() => {
    if (rideId === 0) return;
    const timer = window.setTimeout(() => setRideId(0), HEADER_RIDE_MS);
    return () => window.clearTimeout(timer);
  }, [rideId]);

  useEffect(() => {
    const startRide = () => setRideId((n) => n + 1);

    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const anchor = (e.target as Element | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;
      if (
        nextUrl.pathname === window.location.pathname &&
        nextUrl.search === window.location.search
      ) {
        return;
      }

      // Trang chi tiết bài viết đã có sân khấu xe máy lớn chạy ở giữa màn hình
      if (nextUrl.pathname.startsWith("/posts/")) return;

      startRide();
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener(VIVU_NAV_START_EVENT, startRide);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(VIVU_NAV_START_EVENT, startRide);
    };
  }, []);

  // Ẩn thanh xe mini khi đang ở trang bài viết (đã có xe lớn chạy ở sân khấu chính)
  if (rideId === 0 || pathname.startsWith("/posts/")) return null;

  return (
    <div
      key={rideId}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-0 overflow-visible"
    >
      <div className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-gradient-to-r from-orange-200 via-orange-500 to-orange-200 opacity-85" />
      <div className="overflow-hidden">
        <div className="vivu-scooter-header-rider -mt-7">
          <ScooterSvg className="h-8 w-12 drop-shadow-xs" />
        </div>
      </div>
    </div>
  );
}
