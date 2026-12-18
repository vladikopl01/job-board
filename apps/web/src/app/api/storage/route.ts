import {
  assertLocalJsonMutation,
  errorResponse,
  jsonResponse,
  readJson,
} from "@/features/boards/server/http";
import { cleanup, cleanupSchema, storageOverview } from "@/features/storage/server/service";
import { getDatabase } from "@/server/database";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    assertLocalRead(request);
    return jsonResponse(await storageOverview(getDatabase()));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertLocalJsonMutation(request);
    const command = cleanupSchema.safeParse(await readJson(request));
    if (!command.success)
      return jsonResponse(
        {
          error: {
            code: "INVALID_INPUT",
            message: "Review the selected items before removing them.",
          },
        },
        400,
      );
    const ok = await cleanup(getDatabase(), command.data);
    return ok
      ? jsonResponse({ ok })
      : jsonResponse(
          {
            error: {
              code: "INCOMPLETE",
              message: "Some files could not be removed. Check the remaining items and retry.",
            },
          },
          409,
        );
  } catch (error) {
    return errorResponse(error);
  }
}
