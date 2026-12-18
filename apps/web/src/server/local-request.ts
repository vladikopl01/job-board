import "server-only";
import { BoardRequestError } from "@/features/boards/server/errors";

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function assertLocalRequest(request: Request, read: boolean) {
  let allowed = false;
  try {
    const url = new URL(request.url);
    const host = request.headers.get("host");
    if (host && !/[\s\\/@?#]/.test(host)) {
      const hostUrl = new URL(`${url.protocol}//${host}`);
      // Next.js can build request.url from its bind address rather than the browser's Host.
      const site = request.headers.get("sec-fetch-site");
      const origin = request.headers.get("origin");
      allowed =
        (url.protocol === "http:" || url.protocol === "https:") &&
        loopbackHosts.has(url.hostname) &&
        loopbackHosts.has(hostUrl.hostname) &&
        hostUrl.port === url.port &&
        (origin === hostUrl.origin || (read && origin === null)) &&
        (!read || site === null || site === "same-origin" || site === "none");
    }
  } catch {
    // Malformed authority values are rejected before reading the body or opening SQLite.
  }
  if (!allowed) {
    throw new BoardRequestError({
      status: 403,
      error: {
        code: "FORBIDDEN",
        message: "Open the app on localhost and use the same app origin.",
      },
    });
  }
}

export function assertLocalRead(request: Request) {
  assertLocalRequest(request, true);
}

export function assertLocalMutation(request: Request) {
  assertLocalRequest(request, false);
}
