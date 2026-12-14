import {
  departmentsFor,
  geographyForLocations,
  normalizedPostingSchema,
} from "@job-board/job-boards";
import type Sqlite from "better-sqlite3";

export function registerDiscoveryFunctions(sqlite: Sqlite.Database) {
  // Postings often share a location list. Key by its exact stored JSON so edits take
  // effect immediately, and bound both the number and size of keys per connection.
  const geographyByLocations = new Map<string, ReturnType<typeof geographyForLocations>>();
  function geography(value: unknown) {
    const cacheable = typeof value === "string" && value.length <= 2048;
    const cached = cacheable ? geographyByLocations.get(value) : undefined;
    if (cached) return cached;
    const decoded: unknown = typeof value === "string" ? JSON.parse(value) : value;
    const result = geographyForLocations(normalizedPostingSchema.shape.locations.parse(decoded));
    if (cacheable) {
      if (geographyByLocations.size >= 256) geographyByLocations.clear();
      geographyByLocations.set(value, result);
    }
    return result;
  }
  sqlite.function("posting_countries", { deterministic: true }, (value: unknown) =>
    JSON.stringify(geography(value).countries),
  );
  sqlite.function("posting_regions", { deterministic: true }, (value: unknown) =>
    JSON.stringify(geography(value).regions),
  );
  sqlite.function(
    "posting_departments",
    { deterministic: true },
    (department: unknown, team: unknown) =>
      JSON.stringify(
        departmentsFor({
          department: typeof department === "string" ? department : null,
          team: typeof team === "string" ? team : null,
        }),
      ),
  );
}
