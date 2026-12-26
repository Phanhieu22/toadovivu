import fs from "node:fs/promises";
import path from "node:path";
import { resolveMimeFromKey } from "@/core/domain/media";
import type {
  LegacyMediaFile,
  LegacyMediaReaderPort,
} from "@/core/ports/legacy-media-reader.port";

/**
 * Adapter đọc thư mục ảnh cũ trên ổ đĩa cục bộ (`./data/uploads`).
 */
export class LocalFsLegacyMediaReaderAdapter implements LegacyMediaReaderPort {
  private readonly rootDir: string;

  constructor(uploadsDir = "./data/uploads") {
    this.rootDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), uploadsDir);
  }

  async readFile(segments: string[]): Promise<LegacyMediaFile | null> {
    const targetPath = path.resolve(/*turbopackIgnore: true*/ this.rootDir, ...segments);
    if (!targetPath.startsWith(this.rootDir + path.sep)) {
      return null;
    }

    try {
      const data = await fs.readFile(targetPath);
      return {
        data,
        contentType: resolveMimeFromKey(segments[segments.length - 1] ?? ""),
      };
    } catch {
      return null;
    }
  }
}

/**
 * Null Adapter dùng khi tắt đọc ổ đĩa (ví dụ khi đã migrate 100% lên R2 hoặc chạy Serverless/Workers).
 */
export class NullLegacyMediaReaderAdapter implements LegacyMediaReaderPort {
  async readFile(): Promise<LegacyMediaFile | null> {
    return null;
  }
}
