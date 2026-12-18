import "server-only";
import type { DatabaseConnection } from "@job-board/db";
import { hiddenRepositories } from "@job-board/db/schema";
import { eq } from "drizzle-orm";

type Reader = Pick<DatabaseConnection["db"], "select">;

export function hiddenRepositoryNames(db: Reader) {
  return db
    .select()
    .from(hiddenRepositories)
    .orderBy(hiddenRepositories.name)
    .all()
    .map((row) => row.name);
}

export function isRepositoryHidden(db: Reader, key: string) {
  // Non-GitHub research choices use the source's UUID.
  return (
    key.includes("/") &&
    !!db
      .select()
      .from(hiddenRepositories)
      .where(eq(hiddenRepositories.name, key.toLowerCase()))
      .get()
  );
}
