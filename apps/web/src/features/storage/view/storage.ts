import { z } from "zod";

const categories = ["jobs", "profile", "interviews", "uploads", "cache"] as const;
const storage = z.object({
  estimated: z.literal(true),
  items: z.array(
    z.object({
      id: z.string(),
      category: z.enum(categories),
      label: z.string(),
      bytes: z.int().nonnegative().nullable(),
    }),
  ),
});
const failure = z.object({ error: z.object({ message: z.string() }) });

export type StorageItem = z.infer<typeof storage>["items"][number];
export type Category = StorageItem["category"];
export type Removable = Extract<Category, "interviews" | "uploads" | "cache">;

export const labels = {
  jobs: "Indexed jobs",
  profile: "Profile",
  interviews: "Saved interviews",
  uploads: "Uploaded files",
  cache: "Cache",
};

const actions = {
  interviews: "delete-interviews",
  uploads: "delete-uploads",
  cache: "clear-cache",
};

export async function readStorage({ signal }: { signal: AbortSignal }) {
  const response = await fetch("/api/storage", { cache: "no-store", signal });
  if (!response.ok) throw new Error("Couldn’t measure workspace storage.");
  return storage.parse(await response.json()).items;
}

export async function removeItems({ category, ids }: { category: Removable; ids: string[] }) {
  const response = await fetch("/api/storage", {
    method: "POST",
    mode: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: actions[category], ids }),
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok || !z.object({ ok: z.literal(true) }).safeParse(body).success) {
    const result = failure.safeParse(body);
    throw new Error(result.success ? result.data.error.message : "Couldn’t confirm the removal.");
  }
}

export function canRemove(item: StorageItem) {
  return (
    item.category === "uploads" ||
    item.category === "interviews" ||
    (item.category === "cache" && item.bytes !== null && item.bytes > 0)
  );
}

export function measure(items: StorageItem[]) {
  return {
    bytes: items.reduce((sum, item) => sum + (item.bytes ?? 0), 0),
    incomplete: items.some((item) => item.bytes === null),
  };
}

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const units = ["B", "KB", "MB", "GB", "TB", "PB"];

export function size({ bytes, incomplete }: ReturnType<typeof measure>) {
  if (incomplete && !bytes) return "Unavailable";
  let unit = 0;
  while (bytes >= 1000 && unit < units.length - 1) {
    bytes /= 1000;
    unit++;
  }
  return `${incomplete ? "At least " : ""}${number.format(bytes)} ${units[unit]}`;
}

export function share(bytes: number, total: number) {
  if (!total) return "—";
  const percent = (bytes / total) * 100;
  return percent > 0 && percent < 0.1 ? "<0.1%" : `${number.format(percent)}%`;
}

const visibleItems = 7;

function segment(id: string, label: string, category: Category, items: StorageItem[]) {
  return { id, label, category, items, ...measure(items) };
}

export type Segment = ReturnType<typeof segment>;

export function breakdown(
  items: StorageItem[],
  category: Category | null,
  other: boolean,
  search: string,
) {
  const total = measure(items);
  if (!category) {
    const segments = categories.flatMap((key) => {
      const members = items.filter((item) => item.category === key);
      return members.length ? [segment(key, labels[key], key, members)] : [];
    });
    return { total, scope: total, segments, rows: segments, members: [], inOther: false };
  }

  const members = items
    .filter((item) => item.category === category)
    .sort((a, b) => (b.bytes ?? -1) - (a.bytes ?? -1));
  const term = search.trim().toLowerCase();
  const inOther = other && !term && members.length > visibleItems + 1;
  const scope = inOther ? members.slice(visibleItems) : members;
  const grouped = scope.length > visibleItems + 1;
  const matches = (item: StorageItem) => item.label.toLowerCase().includes(term);
  // Give small matches their own segment without changing the category total.
  const ranked =
    grouped && term ? [...scope.filter(matches), ...scope.filter((item) => !matches(item))] : scope;
  const segments = (grouped ? ranked.slice(0, visibleItems) : ranked).map((item) =>
    segment(`item-${item.id}`, item.label, category, [item]),
  );
  if (grouped) segments.push(segment("other", "Other", category, ranked.slice(visibleItems)));

  // Search and Other expand the list, but each row still belongs to exactly one bar segment.
  const rows =
    term || inOther
      ? segments.flatMap((part) =>
          part.items.filter(matches).map((item) => segment(part.id, item.label, category, [item])),
        )
      : segments;

  return { total, scope: measure(scope), segments, rows, members, inOther };
}
