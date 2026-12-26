import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getMediaStorageUseCase } from "@/container/server";
import { IMMUTABLE_CACHE_CONTROL } from "@/core/domain/media";

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const result = await getMediaStorageUseCase().readOrRedirectMedia({
    segments,
    ifNoneMatch: request.headers.get("if-none-match"),
  });

  switch (result.kind) {
    case "redirect":
      return NextResponse.redirect(result.location, {
        status: result.status,
        headers: {
          "Cache-Control": IMMUTABLE_CACHE_CONTROL,
        },
      });

    case "not-modified":
      return new NextResponse(null, {
        status: 304,
        headers: {
          "Cache-Control": result.cacheControl,
          ETag: result.etag,
        },
      });

    case "stream":
      return new NextResponse(Readable.toWeb(result.stream) as ReadableStream, {
        status: 200,
        headers: {
          "Cache-Control": result.cacheControl,
          "Content-Type": result.contentType,
          "Content-Length": String(result.size),
          ...(result.etag ? { ETag: result.etag } : {}),
        },
      });

    case "buffer":
      return new NextResponse(new Uint8Array(result.data), {
        status: 200,
        headers: {
          "Cache-Control": result.cacheControl,
          "Content-Type": result.contentType,
        },
      });

    case "not-found":
    default:
      return new NextResponse("Not Found", { status: 404 });
  }
}
