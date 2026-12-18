import { agentSettings } from "@job-board/db/schema";
import {
  assertLocalJsonMutation,
  errorResponse,
  jsonResponse,
  readJson,
} from "@/features/boards/server/http";
import { reserveSchema } from "@/features/usage/schemas";
import { loadReserve } from "@/features/usage/server/reserve";
import { getDatabase } from "@/server/database";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  try {
    assertLocalRead(request);
    return jsonResponse({ reserve: loadReserve(getDatabase()) });
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function PUT(request: Request) {
  try {
    assertLocalJsonMutation(request);
    const parsed = reserveSchema.safeParse(await readJson(request));
    if (!parsed.success)
      return jsonResponse({ error: { message: "Enter a percentage from 0 to 100." } }, 400);
    getDatabase()
      .insert(agentSettings)
      .values({ id: 1, ...parsed.data })
      .onConflictDoUpdate({ target: agentSettings.id, set: parsed.data })
      .run();
    return jsonResponse(parsed.data);
  } catch (cause) {
    return errorResponse(cause);
  }
}
