import { modelId } from "@job-board/ai-codex/options";
import { readCodexUsage } from "@job-board/ai-codex";

import { errorResponse, jsonResponse } from "@/features/boards/server/http";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    assertLocalRead(request);
    const model = modelId.safeParse(new URL(request.url).searchParams.get("model"));
    return jsonResponse(
      await readCodexUsage(request.signal, model.success ? model.data : undefined),
    );
  } catch (cause) {
    return errorResponse(cause);
  }
}
