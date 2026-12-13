import { cn } from "@/lib/utils";

export function ScooterSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 132 84"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none overflow-visible", className)}
    >
      {/* Bóng đổ mặt đường */}
      <ellipse cx="70" cy="76" rx="37" ry="3.5" fill="#E7E5E4" />

      {/* Khói pô xe cute bay phía sau */}
      <circle className="vivu-smoke-1" cx="20" cy="62" r="4" fill="#D6D3D1" />
      <circle className="vivu-smoke-2" cx="15" cy="58" r="5" fill="#E7E5E4" />
      <circle className="vivu-smoke-3" cx="22" cy="59" r="3.5" fill="#FDBA74" fillOpacity="0.65" />

      {/* Bánh sau */}
      <g transform="translate(43 64)">
        <g className="vivu-scooter-wheel">
          <circle r="11" fill="#292524" />
          <circle r="7" fill="#FAFAF9" />
          <line x1="-6.5" y1="0" x2="6.5" y2="0" stroke="#A8A29E" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="0" y1="-6.5" x2="0" y2="6.5" stroke="#A8A29E" strokeWidth="1.6" strokeLinecap="round" />
          <circle r="3" fill="#EA580C" />
        </g>
      </g>

      {/* Bánh trước */}
      <g transform="translate(96 64)">
        <g className="vivu-scooter-wheel">
          <circle r="11" fill="#292524" />
          <circle r="7" fill="#FAFAF9" />
          <line x1="-6.5" y1="0" x2="6.5" y2="0" stroke="#A8A29E" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="0" y1="-6.5" x2="0" y2="6.5" stroke="#A8A29E" strokeWidth="1.6" strokeLinecap="round" />
          <circle r="3" fill="#EA580C" />
        </g>
      </g>

      {/* Thân xe + Người lái nhún nhảy */}
      <g className="vivu-scooter-body">
        {/* Ánh đèn pha ấm áp */}
        <path
          d="M106 37L129 31V48L106 42Z"
          fill="url(#vivuHeadlight)"
          opacity="0.7"
        />

        {/* Ống xả nhỏ */}
        <rect x="24" y="60" width="13" height="4.5" rx="2.25" fill="#78716C" />

        {/* Hộp hành lý/máy ảnh mây phía sau */}
        <rect x="25" y="38" width="15" height="12" rx="3.5" fill="#D97706" stroke="#92400E" strokeWidth="1.4" />
        <line x1="25" y1="43" x2="40" y2="43" stroke="#FEF3C7" strokeWidth="1.5" />
        <rect x="31" y="41.5" width="3" height="3.5" rx="1" fill="#FEF3C7" />

        {/* Baga sau */}
        <path d="M27 50H42" stroke="#57534E" strokeWidth="2.2" strokeLinecap="round" />

        {/* Thân sau xe Vespa cam */}
        <path
          d="M31 62C31 50.5 40 44 53 44H64L68 62H31Z"
          fill="#EA580C"
        />
        {/* Đường bóng sáng thân sau */}
        <path
          d="M37 54C40 49.5 46 47.5 55 47.5"
          stroke="#FDBA74"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Sàn để chân & yếm trước xe */}
        <path
          d="M62 62H84C87.5 62 90 59.5 91 55.5L96 36.5C96.6 34 94.7 32 92.2 32H88.5L83.5 55.5C83 57.5 81.2 58.5 79 58.5H63L62 62Z"
          fill="#EA580C"
        />
        {/* Yếm kem mặt trước */}
        <path
          d="M91.5 34.5L86.5 55.5"
          stroke="#FFF7ED"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Dè chắn bùn bánh trước */}
        <path
          d="M84 59C86.5 51.5 95.5 49.5 104.5 54.5C106 55.3 105.5 57.8 103.8 58.2L84 59Z"
          fill="#EA580C"
        />

        {/* Yên xe đôi êm ái */}
        <rect x="43" y="40" width="23" height="6.5" rx="3.25" fill="#44403C" />

        {/* Khăn quàng cổ bay trong gió */}
        <g className="vivu-scooter-scarf">
          <path
            d="M54 28C46 27 40 29.5 35 27.5C37.5 31.5 44 33 54 31.5Z"
            fill="#FB923C"
          />
          <path
            d="M53 30C47 30.8 42 33 38 32.5C41 35 46.5 35.5 54 33Z"
            fill="#FDE68A"
          />
        </g>

        {/* Thân người lái (áo khoác kem xanh) */}
        <path
          d="M52 41C52 33.5 56.5 29 62 29C66.5 29 69 33 70 41H52Z"
          fill="#0F766E"
        />
        {/* Chân người lái đặt trên sàn xe */}
        <path
          d="M63 42L71 48L70 57.5"
          stroke="#292524"
          strokeWidth="4.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <ellipse cx="72" cy="58" rx="4" ry="2.2" fill="#EA580C" />

        {/* Tay cầm lái */}
        <path
          d="M63 33.5L76 35.5L87 31.5"
          stroke="#0F766E"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="88" cy="31" r="2.6" fill="#292524" />

        {/* Cổ lái & Đèn pha tròn cổ điển */}
        <rect x="88" y="28" width="11" height="8" rx="4" fill="#EA580C" />
        <ellipse cx="100" cy="32" rx="3.2" ry="4.2" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.2" />

        {/* Đầu & khuôn mặt cute */}
        <circle cx="62" cy="20.5" r="9.5" fill="#FFEDD5" />
        {/* Má hồng & mắt cười chill */}
        <circle cx="66.5" cy="23" r="1.8" fill="#FDA4AF" />
        <path
          d="M64.5 19.5C65.4 18.3 67.2 18.3 68.1 19.5"
          stroke="#292524"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M64.8 24.8C65.8 25.7 67.2 25.7 68.1 24.8"
          stroke="#292524"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Mũ bảo hiểm bo tròn cute */}
        <path
          d="M52 21C52 14.5 56.8 10 63 10C68.6 10 72.5 13.8 72.8 19H59.5C57.5 19 56 20.5 55.2 23.5L52.3 22.5C52.1 22 52 21.5 52 21Z"
          fill="#FFF7ED"
          stroke="#EA580C"
          strokeWidth="1.8"
        />
        {/* Sọc cam & kính phi công trên mũ */}
        <path d="M56 13.5C59 11.8 64 11.5 68.5 13" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="66.5" y="14" width="6.8" height="4.2" rx="2.1" fill="#38BDF8" stroke="#292524" strokeWidth="1.3" />
      </g>

      <defs>
        <linearGradient id="vivuHeadlight" x1="106" y1="39" x2="129" y2="39" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF08A" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FEF08A" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function ScooterLoader({
  label = "Đang bon bon trên đường…",
  sublabel = "Chờ xíu nha, sắp tới điểm hẹn rồi",
  instant = false,
  fullScreen = false,
  className,
}: {
  label?: string;
  sublabel?: string;
  /** Bật `true` ở trang bài viết để xe chạy ngay từ khung hình đầu tiên trong nhịp nghỉ 0.6s */
  instant?: boolean;
  /** Bật `true` ở các trang không có header như `/write` */
  fullScreen?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      className={cn(
        "flex w-full flex-col items-center justify-center px-5",
        fullScreen ? "min-h-screen bg-white py-20" : "min-h-[54vh] py-16 sm:py-24",
        !instant && "vivu-loader-delayed",
        className,
      )}
    >
      <div className="w-full max-w-xl">
        {/* Cung đường xe máy chạy ngang màn hình */}
        <div className="relative overflow-hidden px-2 pt-4 pb-1">
          {/* Đám mây trang trí nhẹ nhàng */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-2 flex justify-between text-stone-200/80"
          >
            <span className="h-2.5 w-10 rounded-full bg-stone-100" />
            <span className="mt-2 h-2 w-14 rounded-full bg-orange-100/60" />
            <span className="h-2.5 w-9 rounded-full bg-stone-100" />
          </div>

          <div className="vivu-scooter-track-rider">
            <ScooterSvg className="h-18 w-28 sm:h-20 sm:w-32" />
          </div>

          {/* Mặt đường nét đứt chuyển động */}
          <div className="relative mx-auto -mt-1.5 h-[3px] w-full overflow-hidden rounded-full bg-stone-100">
            <div className="vivu-road-dashes h-full w-full" />
          </div>
        </div>

        <div className="mt-5 text-center">
          <p className="font-display text-base font-bold tracking-tight text-stone-800 sm:text-lg">
            {label}
          </p>
          {sublabel && (
            <p className="mt-1 text-xs text-stone-400 sm:text-sm">{sublabel}</p>
          )}
        </div>
      </div>
    </div>
  );
}
