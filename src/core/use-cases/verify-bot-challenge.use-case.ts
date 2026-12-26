import type {
  BotProtectionPort,
  BotProtectionPublicConfig,
  BotVerificationResult,
} from "@/core/ports/bot-protection.port";
import type { EdgeContextPort } from "@/core/ports/edge-context.port";

export class VerifyBotChallengeUseCase {
  constructor(
    private readonly botProtection: BotProtectionPort,
    private readonly edgeContext: EdgeContextPort,
  ) {}

  getClientConfig(): BotProtectionPublicConfig {
    return this.botProtection.getPublicConfig();
  }

  async verifySubmission(input: {
    token: string | null | undefined;
    headers: Headers;
    expectedAction?: string;
  }): Promise<BotVerificationResult> {
    const edgeMeta = this.edgeContext.extractFromHeaders(input.headers);
    return this.botProtection.verify({
      token: input.token,
      remoteIp: edgeMeta.clientIp,
      expectedAction: input.expectedAction,
    });
  }
}
