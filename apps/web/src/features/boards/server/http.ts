import "server-only";

import type { BoardErrorResponse } from "../schemas";
import { BoardRequestError, errorCauses } from "./errors";

import { migrationCommand } from "@/lib/storage-update";
import { assertLocalMutation } from "@/server/local-request";

export function assertLocalJsonMutation(request: Request) {
  assertLocalMutation(request);
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json"
  ) {
    throw new BoardRequestError({
      status: 415,
      error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Send changes as application/json." },
    });
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BoardRequestError({
      status: 400,
      error: { code: "INVALID_JSON", message: "The request body must contain valid JSON." },
    });
  }
}

export function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorResponse(cause: unknown) {
  if (cause instanceof BoardRequestError) {
    return jsonResponse({ error: cause.error } satisfies BoardErrorResponse, cause.status);
  }

  const missingSchema = [...errorCauses(cause)].some((error) =>
    /no such (?:table|column):/.test(error.message),
  );
  const error: BoardErrorResponse["error"] = missingSchema
    ? {
        code: "STORAGE_NOT_READY",
        message: `Local board storage is not ready. Run ${migrationCommand}, then retry.`,
      }
    : {
        code: "STORAGE_ERROR",
        message:
          "Could not access local board storage. Check that the data directory is writable, then retry.",
      };
  return jsonResponse({ error } satisfies BoardErrorResponse, 500);
}
