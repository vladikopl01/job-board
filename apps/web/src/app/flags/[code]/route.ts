import { isCountryCode } from "@job-board/job-boards";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const flags = join(process.cwd(), "node_modules", "flag-icons", "flags", "4x3");

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  if (!isCountryCode(code)) return new Response(null, { status: 404 });

  try {
    const svg = await readFile(join(flags, `${code.toLowerCase()}.svg`), "utf8");
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return new Response(null, { status: 404 });
    }
    throw error;
  }
}
