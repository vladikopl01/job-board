import "server-only";

import type { DatabaseConnection } from "@job-board/db";
import { boardRefreshSettings } from "@job-board/db/schema";

import type { RefreshInterval } from "../schemas";

type Database = DatabaseConnection["db"];

export function readRefreshInterval(db: Pick<Database, "select">): RefreshInterval {
  return (
    db
      .select({ amount: boardRefreshSettings.amount, unit: boardRefreshSettings.unit })
      .from(boardRefreshSettings)
      .get() ?? { amount: 1, unit: "days" }
  );
}

export function saveRefreshInterval(db: Database, interval: RefreshInterval) {
  db.insert(boardRefreshSettings)
    .values({ id: 1, ...interval })
    .onConflictDoUpdate({ target: boardRefreshSettings.id, set: interval })
    .run();
  return interval;
}
