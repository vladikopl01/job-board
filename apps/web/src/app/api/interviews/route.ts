import { after } from "next/server";
import { z } from "zod";
import {
  assertLocalJsonMutation,
  errorResponse,
  jsonResponse,
  readJson,
} from "@/features/boards/server/http";
import { historyQuery, interviewCommand, messageSchema } from "@/features/interviews/schemas";
import {
  acceptCommand,
  details,
  history,
  InterviewError,
  readMessages,
  readRequestPreview,
  requestSequences,
} from "@/features/interviews/server/store";
import { runInterview } from "@/features/interviews/server/coordinator";
import { ProfileConflict } from "@/features/profile/server/service";
import { getDatabase } from "@/server/database";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function failure(error: unknown) {
  if (error instanceof InterviewError || error instanceof ProfileConflict)
    return jsonResponse({ error: { code: "INTERVIEW_CONFLICT", message: error.message } }, 409);
  return errorResponse(error);
}

export function GET(request: Request) {
  try {
    assertLocalRead(request);
    const params = new URL(request.url).searchParams;
    if (!params.size) return jsonResponse(history(getDatabase()));
    if (!params.has("page")) {
      const id = z.uuid().safeParse(params.get("id"));
      if (id.success) return jsonResponse(details(getDatabase(), id.data));
    } else {
      const input = historyQuery.safeParse(Object.fromEntries(params));
      if (input.success) {
        if (params.get("page") === "preview" && input.data.at)
          return jsonResponse(readRequestPreview(getDatabase(), input.data.id, input.data.at));
        const db = getDatabase();
        const result = readMessages(db, input.data);
        return jsonResponse({
          ...result,
          requests: requestSequences(db, input.data.id),
          messages: messageSchema.array().parse(result.messages),
        });
      }
    }
    return jsonResponse(
      { error: { code: "INVALID_INPUT", message: "Select an interview and try again." } },
      400,
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    assertLocalJsonMutation(request);
    const input = interviewCommand.safeParse(await readJson(request));
    if (!input.success)
      return jsonResponse(
        { error: { code: "INVALID_INPUT", message: "Check your message and selected sources." } },
        400,
      );
    const db = getDatabase();
    const claim = acceptCommand(db, input.data);
    if (claim)
      after(async () => {
        await runInterview(db, claim);
      });
    return jsonResponse(details(db, input.data.id), claim ? 202 : 200);
  } catch (error) {
    return failure(error);
  }
}
