// Run only in the permission-limited child process. The PDF arrives on stdin.
import type { getDocument as ReadPdf } from "pdfjs-dist";
import { buffer } from "node:stream/consumers";

const library = process.argv[2];
if (!library) throw new Error("Missing PDF reader.");
console.log = () => {};
const { getDocument }: { getDocument: typeof ReadPdf } = await import(library);
const pdf = await getDocument({
  data: new Uint8Array(await buffer(process.stdin)),
  useWasm: false,
  useSystemFonts: false,
  disableFontFace: true,
  enableXfa: false,
  stopAtErrors: true,
  verbosity: 0,
}).promise;
let text = "";
for (
  let pageNumber = 1;
  pageNumber <= Math.min(pdf.numPages, 30) && text.length < 24_000;
  pageNumber++
) {
  const page = await pdf.getPage(pageNumber);
  const { items } = await page.getTextContent();
  for (const item of items) {
    if ("str" in item) text += item.str + " ";
    if (text.length >= 24_000) break;
  }
  page.cleanup();
}
process.stdout.write(text.slice(0, 24_000));
