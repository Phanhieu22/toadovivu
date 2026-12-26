import { Suspense } from "react";
import { Lock, MessageSquareHeart, Sparkles } from "lucide-react";
import { getVerifyBotChallengeUseCase } from "@/container/server";
import { getCurrentUser } from "@/lib/auth";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { ScooterLoader } from "@/components/ui/scooter-loader";

export const metadata = {
  title: "Đóng góp ý kiến · Vivu",
  description: "Gửi ý kiến đóng góp để cùng xây dựng cộng đồng du lịch & ẩm thực Vivu ngày càng tốt hơn.",
};

export default function FeedbackPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:pt-14">
      <section className="mb-8">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-orange-700">
          <MessageSquareHeart className="h-3.5 w-3.5" /> Lắng nghe người xem
        </p>
        <h1 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-stone-900 sm:text-4xl">
          Đóng góp ý kiến cho Vivu
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600">
          Dù bạn là khách ghé thăm hay thành viên viết bài, mọi lời khen, góp ý cải thiện hay báo lỗi của bạn đều giúp Vivu hoàn thiện hơn mỗi ngày.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
            <p className="text-xs leading-relaxed text-stone-600">
              <b className="text-stone-900">Không cần đăng nhập:</b> Mọi người xem đều có thể gửi ý kiến nhanh chóng hoặc ẩn danh.
            </p>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-stone-700" />
            <p className="text-xs leading-relaxed text-stone-600">
              <b className="text-stone-900">Riêng tư & bảo mật:</b> Ý kiến không hiển thị công khai, chỉ Admin hệ thống mới có quyền đọc.
            </p>
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <ScooterLoader
            label="Đang mở sổ tay góp ý…"
            sublabel="Mọi chia sẻ của bạn đều giúp Vivu tốt hơn mỗi ngày"
            className="min-h-[36vh] py-12"
          />
        }
      >
        <FeedbackFormContainer />
      </Suspense>
    </main>
  );
}

async function FeedbackFormContainer() {
  const [{ profile }, botConfig] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(getVerifyBotChallengeUseCase().getClientConfig()),
  ]);
  return (
    <div className="vivu-chill-reveal">
      <FeedbackForm
        defaultName={profile?.full_name ?? ""}
        defaultEmail={profile?.email ?? ""}
        isLoggedIn={Boolean(profile)}
        turnstileSiteKey={botConfig.enabled ? botConfig.siteKey : null}
      />
    </div>
  );
}
