import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  Clock,
  FileText,
  KeyRound,
  Mail,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import {
  countFeedbacksByStatus,
  countLoggedInUsersByRole,
  countPostsByStatus,
  listLoggedInUsers,
} from "@/lib/db";
import { isSmtpConfigured } from "@/lib/mailer";
import type { Role } from "@/lib/types";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import { AdminNav } from "@/components/admin/admin-nav";
import { UserRoleButton } from "@/components/admin/user-role-button";
import { ScooterLoader } from "@/components/ui/scooter-loader";

export const metadata = { title: "Quản lý tài khoản · Admin Vivu" };

const ROLE_FILTERS: { value: "all" | Role; label: string }[] = [
  { value: "all", label: "Tất cả đã đăng nhập" },
  { value: "admin", label: "Quản trị viên (Admin)" },
  { value: "client", label: "Thành viên (Client)" },
];

export default function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; q?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <ScooterLoader
          label="Đang tải danh sách thành viên…"
          sublabel="Đang đồng bộ thông tin tài khoản & phân quyền"
        />
      }
    >
      <AdminUsersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminUsersContent({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; q?: string }>;
}) {
  const { role: rawRole, q: rawQuery } = await searchParams;
  const { profile } = await getCurrentUser();
  if (!profile) redirect("/login?next=/admin/users");

  if (profile.role !== "admin") {
    return (
      <main className="vivu-chill-reveal mx-auto max-w-xl px-5 py-20">
        <div className="rounded-3xl border border-stone-200 bg-stone-50 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-stone-900">Khu vực dành cho Admin</h1>
          <p className="mt-2 text-sm text-stone-600">
            Tài khoản <b>{profile.email}</b> hiện đang có quyền <b>Client</b>. Bạn có thể nhờ một Quản trị viên hiện tại cấp quyền, hoặc thêm email vào{" "}
            <code className="rounded bg-stone-200/70 px-1.5 py-0.5">.env</code>:
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-stone-900 p-4 text-left text-xs text-stone-100">
            <code>{`ADMIN_EMAILS=${profile.email}`}</code>
          </pre>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
          >
            Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  const activeRole: "all" | Role =
    rawRole === "admin" || rawRole === "client" ? rawRole : "all";
  const query = (rawQuery ?? "").trim();

  const [stats, users, postCounts, feedbackCounts] = await Promise.all([
    countLoggedInUsersByRole(),
    listLoggedInUsers({
      role: activeRole === "all" ? undefined : activeRole,
      query: query || undefined,
    }),
    countPostsByStatus(),
    countFeedbacksByStatus(),
  ]);

  const loggedInEmailsSet = new Set(users.map((u) => u.email.toLowerCase()));
  // Để kiểm tra email trong .env chưa từng đăng nhập (kể cả khi đang filter), lấy từ tập đầy đủ nếu không lọc hoặc hiển thị tất cả envAdminEmails
  const isFiltered = activeRole !== "all" || Boolean(query);

  function buildFilterHref(nextRole: "all" | Role) {
    const sp = new URLSearchParams();
    if (nextRole !== "all") sp.set("role", nextRole);
    if (query) sp.set("q", query);
    const qs = sp.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  }

  return (
    <main className="vivu-chill-reveal mx-auto max-w-6xl px-5 pb-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-600">
            <ShieldCheck className="h-4 w-4" /> Bàn biên tập Admin
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-stone-900 sm:text-4xl">
            Quản lý tài khoản & Phân quyền
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Danh sách các tài khoản đã đăng nhập vào hệ thống Vivu và cấp/thu hồi quyền Quản trị viên.
          </p>
        </div>
      </div>

      <AdminNav
        active="users"
        pendingPosts={postCounts.pending}
        totalUsers={stats.total}
        unreadFeedbacks={feedbackCounts.unread}
      />

      {!isSmtpConfigured() && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 text-xs text-amber-900">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <b>Chế độ xem trước Email (Dev):</b> Hiện{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5">SMTP_USER</code> và{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5">SMTP_PASS</code> trong file{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5">.env</code> đang để trống nên email thông báo khi cấp quyền Admin sẽ được in ra terminal. Hãy điền thông tin SMTP để gửi email thật tới thành viên được phân quyền.
          </p>
        </div>
      )}

      {/* Thống kê & Cấu hình .env */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs lg:col-span-1">
          <div>
            <p className="text-xs font-medium text-stone-500">Đã đăng nhập</p>
            <p className="mt-1 font-display text-2xl font-bold text-stone-900">{stats.total}</p>
          </div>
          <div className="border-l border-stone-100 pl-3">
            <p className="text-xs font-medium text-stone-500">Admin</p>
            <p className="mt-1 font-display text-2xl font-bold text-orange-600">{stats.admin}</p>
          </div>
          <div className="border-l border-stone-100 pl-3">
            <p className="text-xs font-medium text-stone-500">Client</p>
            <p className="mt-1 font-display text-2xl font-bold text-stone-700">{stats.client}</p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 lg:col-span-2">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div className="min-w-0 flex-1 text-xs leading-relaxed text-amber-950">
            <p className="font-semibold">
              Cấu hình <code className="rounded bg-amber-100 px-1.5 py-0.5">ADMIN_EMAILS</code> trong file{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5">.env</code> đang được giữ nguyên & ưu tiên áp dụng
            </p>
            {stats.envAdminEmails.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-amber-800">Email cố định trong .env:</span>
                {stats.envAdminEmails.map((email) => {
                  const seen = !isFiltered ? loggedInEmailsSet.has(email) : undefined;
                  return (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 bg-white px-2.5 py-0.5 font-medium text-amber-900"
                    >
                      <Mail className="h-3 w-3 text-amber-600" />
                      {email}
                      {seen === false && (
                        <span className="text-[10px] text-amber-600">(chưa đăng nhập)</span>
                      )}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1 text-amber-800">
                Hiện <code className="rounded bg-amber-100/80 px-1">ADMIN_EMAILS</code> đang để trống (tài khoản đăng nhập đầu tiên tự động là Admin). Bạn có thể phân quyền trực tiếp bên dưới hoặc khai báo thêm email trong <code className="rounded bg-amber-100/80 px-1">.env</code> bất cứ lúc nào.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bộ lọc & Tìm kiếm */}
      <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {ROLE_FILTERS.map((f) => {
            const active = activeRole === f.value;
            const count =
              f.value === "all" ? stats.total : f.value === "admin" ? stats.admin : stats.client;
            return (
              <Link
                key={f.value}
                href={buildFilterHref(f.value)}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition",
                  active
                    ? "bg-stone-900 text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900",
                )}
              >
                {f.label}
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    active ? "bg-white/20 text-white" : "bg-white text-stone-600",
                  )}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        <form action="/admin/users" method="get" className="relative flex w-full max-w-xs items-center">
          {activeRole !== "all" && <input type="hidden" name="role" value={activeRole} />}
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Tìm theo tên hoặc email…"
            className="w-full rounded-full border border-stone-200 bg-white py-2 pl-9 pr-9 text-sm text-stone-800 outline-none transition focus:border-stone-400"
          />
          {query && (
            <Link
              href={activeRole === "all" ? "/admin/users" : `/admin/users?role=${activeRole}`}
              title="Xoá tìm kiếm"
              className="absolute right-3 text-stone-400 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </Link>
          )}
        </form>
      </div>

      {/* Danh sách người dùng */}
      {users.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-stone-200 px-6 py-20 text-center">
          <Users className="mx-auto h-10 w-10 text-stone-400" />
          <p className="mt-3 font-display text-2xl font-bold text-stone-800">
            Không tìm thấy tài khoản phù hợp
          </p>
          <p className="mt-1 text-sm text-stone-500">
            {query
              ? `Không có người dùng đã đăng nhập nào khớp với từ khoá "${query}".`
              : "Chưa có tài khoản nào ở nhóm này."}
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
          <div className="divide-y divide-stone-100">
            {users.map((user) => {
              const isSelf = user.id === profile.id;
              const initial = (user.full_name ?? user.email ?? "?").trim().charAt(0).toUpperCase();

              return (
                <div
                  key={user.id}
                  className="flex flex-col justify-between gap-4 p-5 transition hover:bg-stone-50/70 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-stone-200 text-sm font-bold text-stone-700 ring-2 ring-stone-100">
                      {user.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.avatar_url}
                          alt=""
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        initial
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-base font-bold text-stone-900">
                          {user.full_name || user.email.split("@")[0]}
                        </p>

                        {isSelf && (
                          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                            Bạn
                          </span>
                        )}

                        {user.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
                            <ShieldCheck className="h-3 w-3 text-orange-400" />
                            {user.is_env_admin ? "Admin (.env)" : "Admin"}
                          </span>
                        ) : (
                          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600">
                            Client
                          </span>
                        )}

                        <span className="rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-500">
                          {user.google_id ? "Google OAuth" : "Dev Local"}
                        </span>
                      </div>

                      <p className="mt-0.5 truncate text-sm text-stone-600">{user.email}</p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Đăng nhập gần nhất:{" "}
                          <b className="font-medium text-stone-600">
                            {formatDateTime(user.last_login_at ?? user.created_at)}
                          </b>
                        </span>
                        <span>Tham gia: {formatDate(user.created_at)}</span>
                        <span className="inline-flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5" />
                          {user.published_posts} đã đăng / {user.total_posts} bài viết
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 pl-14 sm:pl-0">
                    <UserRoleButton
                      userId={user.id}
                      currentRole={user.role}
                      isEnvAdmin={user.is_env_admin}
                      isSelf={isSelf}
                      userName={user.full_name}
                      userEmail={user.email}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
