import type { Statement } from "./schemas";

export function statementLabel(row: Statement) {
  return row.text.slice(0, 64);
}

export function childrenByParent(rows: Statement[]) {
  const children = new Map<string | null, Statement[]>();
  for (const row of rows) {
    const siblings = children.get(row.parentId);
    if (siblings) siblings.push(row);
    else children.set(row.parentId, [row]);
  }
  return children;
}

// Set iteration visits newly added children without recursion, even for long branches.
export function branchIds(rows: Statement[], id: string) {
  const children = childrenByParent(rows);
  const ids = new Set([id]);
  for (const parent of ids) {
    for (const child of children.get(parent) ?? []) ids.add(child.id);
  }
  return ids;
}
