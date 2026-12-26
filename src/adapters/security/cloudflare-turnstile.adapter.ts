import type {
  BotProtectionPort,
  BotProtectionPublicConfig,
  BotVerificationInput,
  BotVerificationResult,
} from "@/core/ports/bot-protection.port";

const TURNSTILE_VERIFY_ENDPOINT = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

interface TurnstileSiteverifyResponse {
  success: boolean;
  "error-codes"?: string[];
  action?: string;
  cdata?: string;
  hostname?: string;
}

export interface CloudflareTurnstileConfig {
  siteKey: string;
  secretKey: string;
  timeoutMs?: number;
}

/**
 * Adapter bảo vệ chống bot bằng Cloudflare Turnstile (miễn phí, không cần giải CAPTCHA thủ công).
 */
export class CloudflareTurnstileAdapter implements BotProtectionPort {
  readonly providerName = "cloudflare-turnstile" as const;

  private readonly siteKey: string;
  private readonly secretKey: string;
  private readonly timeoutMs: number;

  constructor(cfg: CloudflareTurnstileConfig) {
    this.siteKey = cfg.siteKey.trim();
    this.secretKey = cfg.secretKey.trim();
    this.timeoutMs = cfg.timeoutMs ?? 6000;
  }

  getPublicConfig(): BotProtectionPublicConfig {
    return {
      enabled: Boolean(this.siteKey && this.secretKey),
      provider: "cloudflare-turnstile",
      siteKey: this.siteKey || null,
    };
  }

  async verify(input: BotVerificationInput): Promise<BotVerificationResult> {
    const token = input.token?.trim();
    if (!token) {
      return {
        success: false,
        errorMessage: "Vui lòng hoàn tất xác thực bảo mật Cloudflare trước khi gửi.",
        errorCodes: ["missing-input-response"],
      };
    }

    const body = new URLSearchParams();
    body.set("secret", this.secretKey);
    body.set("response", token);
    if (input.remoteIp?.trim()) {
      body.set("remoteip", input.remoteIp.trim());
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(TURNSTILE_VERIFY_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
        signal: controller.signal,
        cache: "no-store",
      });

      if (!res.ok) {
        console.error(`[turnstile] siteverify HTTP ${res.status}`);
        return {
          success: false,
          errorMessage: "Không thể kết nối máy chủ xác thực bảo mật. Vui lòng thử lại.",
          errorCodes: [`http-${res.status}`],
        };
      }

      const data = (await res.json()) as TurnstileSiteverifyResponse;
      if (!data.success) {
        return {
          success: false,
          errorMessage: "Phiên xác thực bảo mật đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.",
          errorCodes: data["error-codes"] ?? ["verification-failed"],
        };
      }

      if (input.expectedAction && data.action && data.action !== input.expectedAction) {
        return {
          success: false,
          errorMessage: "Ngữ cảnh xác thực bảo mật không khớp. Vui lòng tải lại trang.",
          errorCodes: ["action-mismatch"],
        };
      }

      return { success: true };
    } catch (err) {
      console.error("[turnstile] siteverify network error:", err);
      return {
        success: false,
        errorMessage: "Xác thực bảo mật bị gián đoạn. Vui lòng thử lại sau giây lát.",
        errorCodes: ["network-error"],
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
