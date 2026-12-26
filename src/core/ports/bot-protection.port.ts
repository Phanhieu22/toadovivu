export interface BotProtectionPublicConfig {
  enabled: boolean;
  provider: "cloudflare-turnstile" | "none";
  siteKey: string | null;
}

export interface BotVerificationInput {
  token: string | null | undefined;
  remoteIp?: string | null;
  expectedAction?: string;
}

export interface BotVerificationResult {
  success: boolean;
  errorMessage?: string;
  errorCodes?: string[];
}

/**
 * Driven Port (Outbound) cho xác thực người thật / chống bot spam
 * (Cloudflare Turnstile, reCAPTCHA, hCaptcha hoặc Noop khi chạy dev).
 */
export interface BotProtectionPort {
  readonly providerName: "cloudflare-turnstile" | "none";

  getPublicConfig(): BotProtectionPublicConfig;
  verify(input: BotVerificationInput): Promise<BotVerificationResult>;
}
