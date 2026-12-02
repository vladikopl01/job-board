import { after } from "next/server";

import {
  assertLocalJsonMutation,
  errorResponse,
  jsonResponse,
  readJson,
} from "@/features/boards/server/http";
import { deleteArchivedBoard, updateBoard } from "@/features/boards/server/service";
import { drainRefreshes } from "@/features/refresh/server/coordinator";
import { getDatabase } from "@/server/database";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertLocalJsonMutation(request);
    const { id } = await params;
    const input = await readJson(request);
    const { board, refreshQueued } = updateBoard({ id, input });
    if (refreshQueued) {
      const db = getDatabase();
      after(async () => {
        await drainRefreshes({ db });
      });
    }
    return jsonResponse({ board });
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertLocalJsonMutation(request);
    const { id } = await params;
    const input = await readJson(request);
    deleteArchivedBoard({ id, input });
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    return errorResponse(cause);
  }
}
