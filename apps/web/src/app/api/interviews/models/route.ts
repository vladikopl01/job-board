import { readCodexModels } from "@job-board/ai-codex";
import { errorResponse, jsonResponse } from "@/features/boards/server/http";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    assertLocalRead(request);
  } catch (error) {
    return errorResponse(error);
  }
  try {
    return jsonResponse(await readCodexModels(request.signal));
  } catch {
    return jsonResponse(
      { error: { code: "MODELS_UNAVAILABLE", message: "Couldn’t load Codex models." } },
      503,
    );
  }
}
