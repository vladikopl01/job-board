import { Subscribe, type ReactTable, type Row } from "@tanstack/react-table";
import { memo, useCallback, useMemo } from "react";
import { DataTable } from "@/components/data-table/data-table";
import { handleCollectionRowClick } from "@/components/collection/row-navigation";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { VirtualCollection } from "@/components/collection/virtual-collection";

import type { CollectionLayout } from "@/components/collection/collection-views";
import { JobCard } from "./job-card";
import { JobActionsContext, useJobActions, type JobActions } from "./job-columns";
import type { JobListItem } from "./schemas";

type JobsCollectionProps = JobActions & {
  table: ReactTable<DataTableFeatures, JobListItem, unknown>;
  inbox: boolean;
  layout: CollectionLayout;
  history: boolean;
  label: string;
  emptyState?: React.ReactNode;
  selecting: boolean;
  activeId: string | null;
};

// One confirmed result set supplies all three layouts, including selection and reader links.
export function JobsCollection({
  table,
  inbox,
  layout,
  history,
  label,
  emptyState,
  selecting,
  selectionDisabled,
  readPending,
  activeId,
  postingHref,
  onOpen,
  onRead,
}: JobsCollectionProps) {
  const actions = useMemo(
    () => ({ selectionDisabled, readPending, postingHref, onOpen, onRead }),
    [selectionDisabled, readPending, postingHref, onOpen, onRead],
  );
  const getRowProps = useCallback(
    (job: JobListItem) => ({
      id: `posting-${job.id}`,
      "data-posting-id": job.id,
      "aria-current": activeId === job.id || undefined,
      className: "cursor-pointer",
      onClick: handleCollectionRowClick,
    }),
    [activeId],
  );
  return (
    <JobActionsContext value={actions}>
      {layout === "table" ? (
        <DataTable
          table={table}
          emptyState={emptyState}
          aria-label={label}
          activeRowId={activeId}
          getRowProps={getRowProps}
          className="min-w-0"
        />
      ) : (
        (emptyState ?? (
          <VirtualCollection
            items={table.getRowModel().rows}
            cards={layout === "cards"}
            label={label}
            estimateSize={layout === "cards" ? 196 : 164}
            activeId={activeId}
          >
            {(row) => (
              <JobCardRow
                row={row}
                presentation={layout === "cards" ? "card" : "list"}
                showReadStatus={!inbox}
                history={history}
                active={activeId === row.id}
                selecting={selecting}
              />
            )}
          </VirtualCollection>
        ))
      )}
    </JobActionsContext>
  );
}

const JobCardRow = memo(function JobCardRow({
  row,
  selecting,
  ...props
}: {
  row: Row<DataTableFeatures, JobListItem>;
  selecting: boolean;
  active: boolean;
  history: boolean;
  showReadStatus: boolean;
  presentation: "card" | "list";
}) {
  const { selectionDisabled, readPending, postingHref, onOpen, onRead } = useJobActions();
  const href = useMemo(() => postingHref(row.id), [postingHref, row.id]);
  return (
    <Subscribe source={row.table.store} selector={(state) => state.rowSelection[row.id] === true}>
      {(selected) => (
        <JobCard
          {...props}
          job={row.original}
          href={href}
          onOpen={() => onOpen(row.id)}
          selection={
            selecting
              ? { selected, disabled: selectionDisabled, onSelect: () => row.toggleSelected() }
              : null
          }
          readPending={readPending}
          onRead={() => onRead(row.original)}
        />
      )}
    </Subscribe>
  );
});
