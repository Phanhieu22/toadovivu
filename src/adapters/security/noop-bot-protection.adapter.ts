import type {
  BotProtectionPort,
  BotProtectionPublicConfig,
  BotVerificationResult,
} from "@/core/ports/bot-protection.port";

/**
 * Adapter bỏ qua kiểm tra bot (dùng ở môi trường Local Dev khi chưa điền TURNSTILE_SECRET_KEY).
 */
export class NoopBotProtectionAdapter implements BotProtectionPort {
  readonly providerName = "none" as const;

  getPublicConfig(): BotProtectionPublicConfig {
    return {
      enabled: false,
      provider: "none",
      siteKey: null,
    };
  }

  async verify(): Promise<BotVerificationResult> {
    return { success: true };
  }
}
