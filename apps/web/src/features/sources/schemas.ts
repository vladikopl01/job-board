import { z } from "zod";

export const maxUploadBytes = 5 * 1024 * 1024;
export const sourceKinds = [
  "github",
  "repository",
  "website",
  "social",
  "employer",
  "file",
] as const;
export type SourceKind = (typeof sourceKinds)[number];

export const sourceList = z.array(
  z.object({ id: z.uuid(), kind: z.enum(sourceKinds), label: z.string() }),
);

const username = z
  .string()
  .trim()
  .overwrite((name) => name.replace(/^@/, ""))
  .toLowerCase()
  .regex(/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/, "Enter a GitHub username.");

export const repositoryName = z
  .string()
  .trim()
  .overwrite((name) => name.replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, ""))
  .toLowerCase()
  .regex(
    /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/(?!\.{1,2}$)[a-z\d._-]{1,100}$/,
    "Use owner/repository or a GitHub repository URL.",
  );

export const address = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!URL.canParse(value) || /[\\\s?#]/.test(value)) return false;
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^[a-z\d.-]+\.[a-z]{2,}$/i.test(url.hostname) &&
      !/\.(?:localhost|local|internal|onion)$/i.test(url.hostname)
    );
  }, "Use a public HTTPS page without credentials, query parameters or a fragment.")
  .transform((value) => new URL(value).href);

export const sourceCommand = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("github"), value: username }),
  z.strictObject({
    kind: z.literal("repository"),
    value: repositoryName,
    username: username.optional(),
  }),
  z.strictObject({ kind: z.enum(["website", "social", "employer"]), value: address }),
  z.strictObject({
    kind: z.literal("file"),
    name: z
      .string()
      .trim()
      .max(180)
      .regex(/^[^\\/\p{Cc}]+[.](?:pdf|md|txt)$/iu, "Choose a PDF, Markdown or text file."),
    content: z
      .string()
      .min(1)
      .max(4 * Math.ceil(maxUploadBytes / 3))
      .base64(),
  }),
  z.strictObject({ kind: z.literal("open-file"), id: z.uuid() }),
  z.strictObject({ kind: z.literal("disconnect"), id: z.uuid() }),
]);
