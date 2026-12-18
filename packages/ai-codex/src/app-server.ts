import { z } from "zod";
import { CodexError, runCodex } from "./runtime.ts";

const rpc = z.object({
  id: z.number().optional(),
  result: z.unknown().optional(),
  error: z.unknown().optional(),
  method: z.string().optional(),
});

type Request = { method: string; params?: object };

export async function callAppServer(
  signal: AbortSignal | undefined,
  first: Request,
  nextRequest: (id: number, result: unknown) => Request | null,
) {
  const send = (input: NodeJS.WritableStream, packet: object) =>
    input.write(JSON.stringify(packet) + "\n");
  let next = 0;
  let done = false;
  await runCodex({
    command: "app-server",
    args: ["--stdio"],
    timeout: 12_000,
    signal,
    start(input) {
      send(input, {
        id: 0,
        method: "initialize",
        params: { clientInfo: { name: "job_board", version: "0.1.0" } },
      });
    },
    receive(data, input) {
      const { id, result, error, method } = rpc.parse(data);
      if (error || (method === "account/updated" && next > 1)) throw new CodexError("unavailable");
      if (id === undefined) return;
      if (done || id !== next++) throw new CodexError("invalid-response");
      if (id === 0) send(input, { method: "initialized" });
      const request = id === 0 ? first : nextRequest(id, result);
      if (request) send(input, { id: next, ...request });
      else {
        done = true;
        input.end();
      }
    },
  });
  if (!done) throw new CodexError("invalid-response");
}
