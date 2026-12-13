import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { CATEGORY_LABEL, type Category } from "./types";

export interface SendMailResult {
  sent: boolean;
  reason?: "smtp_not_configured" | "local_address" | "missing_recipient" | "send_error";
  error?: string;
}

interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function getAppUrl(): string {
  const raw =
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function getSmtpSettings(): SmtpSettings | null {
  const host = process.env.SMTP_HOST?.trim() ?? "";
  if (!host) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" ||
    (process.env.SMTP_SECURE === undefined && port === 465);
  const user = process.env.SMTP_USER?.trim() ?? "";
  const rawPass = process.env.SMTP_PASS?.trim() ?? "";
  const pass = host.toLowerCase().includes("gmail.com")
    ? rawPass.replace(/\s+/g, "")
    : rawPass;

  // Với các máy chủ SMTP yêu cầu xác thực (như smtp.gmail.com), cần có đủ user & pass
  const isLocalRelay = host === "localhost" || host === "127.0.0.1" || host === "mailpit";
  if (!isLocalRelay && (!user || !pass)) {
    return null;
  }

  const from =
    process.env.SMTP_FROM?.trim() ||
    (user ? `"Vivu." <${user}>` : '"Vivu." <no-reply@vivu.local>');

  return { host, port, secure, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  return getSmtpSettings() !== null;
}

declare global {
  var __vivuMailTransporter: { key: string; client: Transporter } | undefined;
}

function getTransporter(cfg: SmtpSettings): Transporter {
  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}`;
  if (!globalThis.__vivuMailTransporter || globalThis.__vivuMailTransporter.key !== key) {
    const client = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    });
    globalThis.__vivuMailTransporter = { key, client };
  }
  return globalThis.__vivuMailTransporter.client;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function deliverEmail(params: {
  to: string | null | undefined;
  subject: string;
  text: string;
  html: string;
}): Promise<SendMailResult> {
  const recipient = params.to?.trim().toLowerCase();
  if (!recipient) {
    return { sent: false, reason: "missing_recipient" };
  }

  if (recipient.endsWith("@vivu.local")) {
    console.info(
      `[Vivu Mailer] Bỏ qua gửi SMTP thật tới email nội bộ (${recipient}) | Tiêu đề: ${params.subject}`,
    );
    return { sent: false, reason: "local_address" };
  }

  const cfg = getSmtpSettings();
  if (!cfg) {
    console.info(
      `[Vivu Mailer - Chưa cấu hình SMTP_USER/SMTP_PASS trong .env]\n  Tới: ${recipient}\n  Tiêu đề: ${params.subject}\n  Nội dung:\n${params.text}\n`,
    );
    return { sent: false, reason: "smtp_not_configured" };
  }

  try {
    const transporter = getTransporter(cfg);
    await transporter.sendMail({
      from: cfg.from,
      to: recipient,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { sent: true };
  } catch (err) {
    const msg = (err as Error)?.message || String(err);
    console.error(`[Vivu Mailer] Gửi email tới ${recipient} thất bại:`, msg);
    return { sent: false, reason: "send_error", error: msg };
  }
}

function wrapEmailLayout(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f5f4;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e7e5e4;">
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #f5f5f4;">
              <span style="font-size:26px;font-weight:800;letter-spacing:-0.5px;color:#1c1917;">Vivu<span style="color:#ea580c;">.</span></span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 32px 32px;font-size:15px;line-height:1.65;color:#44403c;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#fafaf9;border-top:1px solid #f5f5f4;font-size:12px;color:#78716c;text-align:center;">
              Email tự động từ cộng đồng review ẩm thực &amp; du lịch <strong>Vivu.</strong>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface PostEmailContext {
  authorEmail: string | null | undefined;
  authorName: string | null | undefined;
  postTitle: string;
  postSlug: string;
  category: Category;
  placeName?: string | null;
  province?: string | null;
}

/**
 * Email 1: Gửi ngay khi tác giả gửi bài (bài chưa được đăng, đang ở trạng thái chờ Admin duyệt).
 */
export async function sendPostPendingReviewEmail(ctx: PostEmailContext): Promise<SendMailResult> {
  const appUrl = getAppUrl();
  const myPostsUrl = `${appUrl}/me`;
  const displayName = ctx.authorName?.trim() || "bạn";
  const title = ctx.postTitle.trim() || "Bài viết mới";
  const place = [ctx.placeName, ctx.province].filter(Boolean).join(" · ");
  const categoryLabel = CATEGORY_LABEL[ctx.category] ?? ctx.category;

  const subject = `[Vivu] Cảm ơn bạn đã gửi bài "${title}" — Đang chờ Admin duyệt`;

  const text = [
    `Xin chào ${displayName},`,
    "",
    `Cảm ơn bạn rất nhiều vì đã dành thời gian viết bài và chia sẻ trải nghiệm lên cộng đồng Vivu!`,
    "",
    `Thông tin bài viết của bạn:`,
    `- Tiêu đề: ${title}`,
    `- Chuyên mục: ${categoryLabel}`,
    place ? `- Địa điểm: ${place}` : null,
    `- Trạng thái: Đang chờ Admin kiểm duyệt (chưa đăng công khai)`,
    "",
    `Lưu ý: Bài viết hiện chưa được đăng lên trang chủ và cần được đội ngũ Quản trị viên (Admin) kiểm duyệt nội dung & hình ảnh trước khi xuất bản. Ngay khi bài viết được duyệt, chúng tôi sẽ gửi email thông báo cho bạn.`,
    "",
    `Bạn có thể theo dõi trạng thái bài viết tại: ${myPostsUrl}`,
    "",
    `Trân trọng,`,
    `Đội ngũ biên tập Vivu.`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:16px;color:#1c1917;">Xin chào <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 16px 0;">
      Cảm ơn bạn rất nhiều vì đã dành thời gian viết review và chia sẻ trải nghiệm đáng nhớ của mình với cộng đồng <strong>Vivu.</strong>!
    </p>

    <div style="margin:20px 0;padding:18px 20px;background-color:#fafaf9;border:1px solid #e7e5e4;border-radius:14px;">
      <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#ea580c;">
        Thông tin bài viết đã nhận
      </p>
      <p style="margin:0 0 8px 0;font-size:17px;font-weight:700;color:#1c1917;">
        ${escapeHtml(title)}
      </p>
      <p style="margin:0 0 6px 0;font-size:13px;color:#57534e;">
        <strong>Chuyên mục:</strong> ${escapeHtml(categoryLabel)}
        ${place ? ` &nbsp;·&nbsp; <strong>Địa điểm:</strong> ${escapeHtml(place)}` : ""}
      </p>
      <p style="margin:10px 0 0 0;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#fef3c7;color:#92400e;font-size:12px;font-weight:600;">
          ⏳ Chưa đăng · Đang chờ Admin duyệt
        </span>
      </p>
    </div>

    <p style="margin:0 0 16px 0;">
      Bài viết của bạn hiện <strong>chưa hiển thị công khai</strong> và đang trong hàng đợi để <strong>Admin kiểm duyệt</strong> nội dung cùng bố cục hình ảnh. Ngay sau khi bài viết được duyệt đăng, hệ thống sẽ gửi email thông báo kèm đường dẫn bài viết cho bạn.
    </p>

    <div style="margin:24px 0 8px 0;">
      <a href="${escapeHtml(myPostsUrl)}" style="display:inline-block;padding:12px 22px;background-color:#1c1917;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
        Xem trạng thái bài viết của tôi
      </a>
    </div>
  `;

  return deliverEmail({
    to: ctx.authorEmail,
    subject,
    text,
    html: wrapEmailLayout(bodyHtml),
  });
}

/**
 * Email 2: Gửi cảm ơn sau khi bài viết được Admin duyệt và xuất bản công khai.
 */
export async function sendPostApprovedThankYouEmail(
  ctx: PostEmailContext & {
    adminNote?: string | null;
    adminName?: string | null;
  },
): Promise<SendMailResult> {
  const appUrl = getAppUrl();
  const postUrl = `${appUrl}/posts/${encodeURIComponent(ctx.postSlug)}`;
  const displayName = ctx.authorName?.trim() || "bạn";
  const title = ctx.postTitle.trim() || "Bài viết của bạn";
  const place = [ctx.placeName, ctx.province].filter(Boolean).join(" · ");
  const categoryLabel = CATEGORY_LABEL[ctx.category] ?? ctx.category;
  const customNote = ctx.adminNote?.trim() || "";
  const reviewerLabel = ctx.adminName?.trim() || "Ban biên tập Vivu";

  const subject = `[Vivu] Cảm ơn bạn! Bài viết "${title}" đã được duyệt & đăng tải`;

  const text = [
    `Xin chào ${displayName},`,
    "",
    `Tin vui từ Vivu! Bài viết "${title}" của bạn đã được Admin kiểm duyệt và chính thức đăng công khai trên trang chủ Vivu.`,
    `Cảm ơn bạn thật nhiều vì đã đóng góp một bài chia sẻ chất lượng cho cộng đồng yêu ẩm thực & du lịch Việt Nam!`,
    customNote ? "" : null,
    customNote ? `Lời nhắn cảm ơn từ ${reviewerLabel}:` : null,
    customNote ? `"${customNote}"` : null,
    "",
    `Xem bài viết của bạn tại: ${postUrl}`,
    "",
    `Hy vọng sẽ tiếp tục được đón đọc thêm nhiều hành trình và trải nghiệm thú vị tiếp theo từ bạn!`,
    "",
    `Trân trọng,`,
    `Đội ngũ biên tập Vivu.`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const customNoteHtml = customNote
    ? `
    <div style="margin:20px 0;padding:16px 20px;background-color:#fff7ed;border-left:4px solid #ea580c;border-radius:12px;">
      <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:#c2410c;">
        💌 Lời nhắn từ ${escapeHtml(reviewerLabel)}
      </p>
      <p style="margin:0;font-size:14px;color:#431407;white-space:pre-line;">${escapeHtml(customNote)}</p>
    </div>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:16px;color:#1c1917;">Xin chào <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 16px 0;">
      Bài viết của bạn đã được Admin duyệt và <strong>chính thức xuất bản công khai</strong> trên <strong>Vivu.</strong>! Cảm ơn bạn thật nhiều vì đã dành tâm huyết chia sẻ câu chuyện và hình ảnh tuyệt vời cho cộng đồng.
    </p>

    ${customNoteHtml}

    <div style="margin:20px 0;padding:18px 20px;background-color:#fafaf9;border:1px solid #e7e5e4;border-radius:14px;">
      <p style="margin:0 0 8px 0;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#d1fae5;color:#065f46;font-size:12px;font-weight:600;">
          ✓ Đã duyệt &amp; Đăng công khai
        </span>
      </p>
      <p style="margin:8px 0 6px 0;font-size:17px;font-weight:700;color:#1c1917;">
        ${escapeHtml(title)}
      </p>
      <p style="margin:0;font-size:13px;color:#57534e;">
        <strong>Chuyên mục:</strong> ${escapeHtml(categoryLabel)}
        ${place ? ` &nbsp;·&nbsp; <strong>Địa điểm:</strong> ${escapeHtml(place)}` : ""}
      </p>
    </div>

    <div style="margin:24px 0 16px 0;">
      <a href="${escapeHtml(postUrl)}" style="display:inline-block;padding:12px 24px;background-color:#ea580c;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
        Xem bài viết đã đăng trên Vivu
      </a>
    </div>

    <p style="margin:0;font-size:14px;color:#78716c;">
      Mong chờ những bài review quán ngon và điểm đến thú vị tiếp theo từ bạn!
    </p>
  `;

  return deliverEmail({
    to: ctx.authorEmail,
    subject,
    text,
    html: wrapEmailLayout(bodyHtml),
  });
}

export interface AdminRoleEmailContext {
  recipientEmail: string | null | undefined;
  recipientName?: string | null;
  grantedByName?: string | null;
  grantedByEmail?: string | null;
  adminNote?: string | null;
}

/**
 * Email 3: Gửi thông báo chúc mừng khi một thành viên vừa được Admin cấp quyền Quản trị viên (Admin).
 */
export async function sendAdminRoleGrantedEmail(
  ctx: AdminRoleEmailContext,
): Promise<SendMailResult> {
  const appUrl = getAppUrl();
  const adminUrl = `${appUrl}/admin`;
  const feedbackAdminUrl = `${appUrl}/admin/feedback`;
  const displayName = ctx.recipientName?.trim() || "bạn";
  const actorLabel =
    ctx.grantedByName?.trim() ||
    ctx.grantedByEmail?.trim() ||
    "Quản trị viên Vivu";
  const customNote = ctx.adminNote?.trim() || "";
  const recipientEmailDisplay = ctx.recipientEmail?.trim() || "";

  const subject = `[Vivu] Chúc mừng! Tài khoản của bạn đã được cấp quyền Quản trị viên (Admin)`;

  const text = [
    `Xin chào ${displayName},`,
    "",
    `${actorLabel} vừa cấp quyền Quản trị viên (Admin) cho tài khoản Vivu của bạn (${recipientEmailDisplay}).`,
    `Quyền hạn mới đã có hiệu lực ngay lập tức mà không cần đăng xuất hay đăng nhập lại.`,
    customNote ? "" : null,
    customNote ? `Lời nhắn từ ${actorLabel}:` : null,
    customNote ? `"${customNote}"` : null,
    "",
    `Với vai trò Quản trị viên (Admin), bạn có thể:`,
    `- Kiểm duyệt & xuất bản bài review cộng đồng (${adminUrl})`,
    `- Đọc & phản hồi hộp thư Đóng góp ý kiến của người xem (${feedbackAdminUrl})`,
    `- Viết bài review và đăng ngay không cần chờ duyệt (${appUrl}/write)`,
    `- Quản lý thành viên & phân quyền tài khoản (${appUrl}/admin/users)`,
    "",
    `Truy cập Bàn biên tập Admin ngay tại: ${adminUrl}`,
    "",
    `Nếu bạn có bất kỳ thắc mắc nào về việc phân quyền này, vui lòng liên hệ đội ngũ quản trị Vivu.`,
    "",
    `Trân trọng,`,
    `Đội ngũ biên tập Vivu.`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const customNoteHtml = customNote
    ? `
    <div style="margin:20px 0;padding:16px 20px;background-color:#fff7ed;border-left:4px solid #ea580c;border-radius:12px;">
      <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:#c2410c;">
        💌 Lời nhắn từ ${escapeHtml(actorLabel)}
      </p>
      <p style="margin:0;font-size:14px;color:#431407;white-space:pre-line;">${escapeHtml(customNote)}</p>
    </div>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:16px;color:#1c1917;">Xin chào <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 16px 0;">
      <strong>${escapeHtml(actorLabel)}</strong> vừa cấp quyền <strong>Quản trị viên (Admin)</strong> cho tài khoản của bạn trên <strong>Vivu.</strong> Chào mừng bạn gia nhập Bàn biên tập!
    </p>

    ${customNoteHtml}

    <div style="margin:20px 0;padding:18px 20px;background-color:#fafaf9;border:1px solid #e7e5e4;border-radius:14px;">
      <p style="margin:0 0 10px 0;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#1c1917;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
          ★ Admin · Có hiệu lực ngay
        </span>
      </p>
      ${
        recipientEmailDisplay
          ? `<p style="margin:0 0 12px 0;font-size:13px;color:#57534e;"><strong>Tài khoản:</strong> ${escapeHtml(recipientEmailDisplay)} &nbsp;·&nbsp; <strong>Người cấp:</strong> ${escapeHtml(actorLabel)}</p>`
          : ""
      }
      <p style="margin:0 0 8px 0;font-size:13px;font-weight:700;color:#1c1917;">Quyền hạn mới của bạn:</p>
      <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#44403c;">
        <li><strong>Kiểm duyệt bài viết:</strong> Xem trước bố cục ảnh, duyệt đăng hoặc góp ý chỉnh sửa bài review cộng đồng.</li>
        <li><strong>Hộp thư góp ý:</strong> Đọc và quản lý các ý kiến đóng góp từ người xem Vivu.</li>
        <li><strong>Xuất bản tức thì:</strong> Viết bài review và đăng thẳng lên trang chủ không cần qua hàng chờ.</li>
        <li><strong>Quản lý thành viên:</strong> Theo dõi danh sách tài khoản và hỗ trợ phân quyền hệ thống.</li>
      </ul>
    </div>

    <div style="margin:24px 0 16px 0;">
      <a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:12px 24px;background-color:#ea580c;color:#ffffff;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;">
        Truy cập Bàn biên tập Admin
      </a>
    </div>

    <p style="margin:0;font-size:13px;color:#78716c;">
      Quyền Admin đã được kích hoạt sẵn trên phiên đăng nhập hiện tại của bạn. Nếu có thắc mắc về việc phân quyền này, vui lòng liên hệ đội ngũ quản trị Vivu.
    </p>
  `;

  return deliverEmail({
    to: ctx.recipientEmail,
    subject,
    text,
    html: wrapEmailLayout(bodyHtml),
  });
}
