import { assertLocalJsonMutation, jsonResponse, readJson } from "@/features/boards/server/http";
import { indexingErrorResponse } from "@/features/jobs/server/errors";
import { validated } from "@/features/jobs/server/validation";
import { refreshIntervalSchema } from "@/features/refresh/schemas";
import { readRefreshInterval, saveRefreshInterval } from "@/features/refresh/server/settings";
import { getDatabase } from "@/server/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  try {
    return jsonResponse(readRefreshInterval(getDatabase()));
  } catch (cause) {
    return indexingErrorResponse(cause);
  }
}

export async function PUT(request: Request) {
  try {
    assertLocalJsonMutation(request);
    const interval = validated(refreshIntervalSchema, await readJson(request));
    return jsonResponse(saveRefreshInterval(getDatabase(), interval));
  } catch (cause) {
    return indexingErrorResponse(cause);
  }
}
