import { ZodError } from "zod";

import { BoardRequestError, errorCauses } from "@/features/boards/server/errors";
import { assertLocalJsonMutation, jsonResponse, readJson } from "@/features/boards/server/http";
import {
  changeProfile,
  ProfileConflict,
  readProfile,
  readRepositories,
} from "@/features/profile/server/service";
import { migrationCommand } from "@/lib/storage-update";
import { getDatabase } from "@/server/database";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(cause: unknown) {
  if (cause instanceof BoardRequestError) return jsonResponse({ error: cause.error }, cause.status);
  if (cause instanceof ZodError)
    return jsonResponse(
      {
        error: {
          code: "INVALID_INPUT",
          message: cause.issues[0]?.message ?? "Check your entry and try again.",
        },
      },
      400,
    );
  if (cause instanceof ProfileConflict)
    return jsonResponse({ error: { code: "PROFILE_CONFLICT", message: cause.message } }, 409);
  const missing = [...errorCauses(cause)].some((error) =>
    /no such (?:table|column):/u.test(error.message),
  );
  return jsonResponse(
    {
      error: {
        code: missing ? "STORAGE_NOT_READY" : "STORAGE_ERROR",
        message: missing
          ? `Profile storage needs an update. Run ${migrationCommand}, then try again.`
          : "Could not access the profile. Check local storage and try again.",
      },
    },
    500,
  );
}

export function GET(request: Request) {
  try {
    assertLocalRead(request);
    if (new URL(request.url).searchParams.get("view") === "repositories")
      return jsonResponse(readRepositories(getDatabase()));
    return jsonResponse(readProfile(getDatabase()));
  } catch (cause) {
    return failure(cause);
  }
}

export async function POST(request: Request) {
  try {
    assertLocalJsonMutation(request);
    const input = await readJson(request);
    return jsonResponse(changeProfile(getDatabase(), input));
  } catch (cause) {
    return failure(cause);
  }
}
