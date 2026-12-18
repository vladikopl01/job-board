import {
  assertLocalJsonMutation,
  errorResponse,
  jsonResponse,
} from "@/features/boards/server/http";
import { maxUploadBytes, sourceCommand, sourceList } from "@/features/sources/schemas";
import { isRepositoryHidden } from "@/features/sources/server/hidden-repositories";
import {
  connectSource,
  disconnectSource,
  listSources,
  openSourceFile,
  SourceError,
} from "@/features/sources/server/service";
import { getDatabase } from "@/server/database";
import { assertLocalRead } from "@/server/local-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  try {
    assertLocalRead(request);
    return jsonResponse(sourceList.parse(listSources(getDatabase())));
  } catch (error) {
    return errorResponse(error);
  }
}

// Include base64 overhead, then enforce the limit even on chunked requests.
async function readCommand(request: Request) {
  const maxBytes = 4 * Math.ceil(maxUploadBytes / 3) + 4096;
  const reader = request.body?.getReader();
  if (!reader) throw new SourceError("Choose a source first.");
  const parts: Buffer[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        throw new SourceError("Choose a file up to 5 MB.");
      }
      parts.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  let input: unknown;
  try {
    input = JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new SourceError("Check the source details and try again.");
  }
  const parsed = sourceCommand.safeParse(input);
  if (!parsed.success) throw new SourceError("Check the source details and try again.");
  return parsed.data;
}

export async function POST(request: Request) {
  try {
    assertLocalJsonMutation(request);
    const command = await readCommand(request);
    const db = getDatabase();
    if (command.kind === "repository" && isRepositoryHidden(db, command.value)) {
      throw new SourceError("Restore this repository in Settings → Profile before adding it.");
    }
    if (command.kind === "disconnect") disconnectSource(db, command.id);
    else if (command.kind === "open-file") await openSourceFile(db, command.id, request.signal);
    else await connectSource(db, command, request.signal);
    return jsonResponse(sourceList.parse(listSources(db)));
  } catch (error) {
    if (error instanceof SourceError)
      return jsonResponse({ error: { code: "SOURCE_ERROR", message: error.message } }, 400);
    return errorResponse(error);
  }
}
