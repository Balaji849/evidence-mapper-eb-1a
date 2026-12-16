import { memo } from "react";
import type { EvidenceEntryDTO, PatchEntryRequest } from "@/lib/schemas";
import { EntryCard, StatusBadge } from "./EntryCard";

export type EntryLoadState = { status: "loading" | "ready" } | { status: "error"; message: string };

type EntryLoadProps = { loadState: EntryLoadState; onRetry: () => void };

function LoadFeedback({ loadState, onRetry }: EntryLoadProps) {
  if (loadState.status === "error") {
    return (
      <div className="entry-empty">
        <p role="alert">{loadState.message}</p>
        <button className="button button-secondary" type="button" onClick={onRetry}>Retry loading entries</button>
      </div>
    );
  }

  if (loadState.status === "loading") {
    return <div className="entry-empty"><p role="status">Loading saved entries…</p></div>;
  }

  return null;
}

function EmptyEntries({ manager }: { manager?: boolean }) {
  return (
    <div className="entry-empty">
      <div className="empty-art" aria-hidden="true"><span><i /></span></div>
      <h3>{manager ? "No entries to review" : "No evidence entries yet"}</h3>
      <p>{manager
        ? "Submitted achievements will appear in the review queue."
        : "Analyze an achievement to see a suggested criterion and a proof checklist."}</p>
    </div>
  );
}

export const EntryList = memo(function EntryList({
  entries,
  onPatch,
  loadState,
  onRetry,
}: EntryLoadProps & {
  entries: EvidenceEntryDTO[];
  onPatch: (entryId: string, patch: PatchEntryRequest) => Promise<void>;
}) {
  return (
    <section className="panel evidence-panel" aria-labelledby="evidence-heading">
      <div className="panel-heading">
        <div className="heading-row">
          <h3 id="evidence-heading" tabIndex={-1}>Evidence entries</h3>
          {loadState.status === "ready" && (
            <span className="entry-count">{entries.length} {entries.length === 1 ? "entry" : "entries"}</span>
          )}
        </div>
        <p>Suggested matches and supporting documents.</p>
      </div>
      <div className="sr-only" role="status">{entries.length > 0 && `${entries.length} ${entries.length === 1 ? "entry" : "entries"} in the workspace. Latest analysis: ${entries[0].criterionTitle ?? "no matching EB-1A criterion"}.`}</div>
      <LoadFeedback loadState={loadState} onRetry={onRetry} />
      {entries.length ? (
        <ol className="entry-list">
          {entries.map((entry) => <li key={entry.id}><EntryCard entry={entry} onPatch={onPatch} /></li>)}
        </ol>
      ) : loadState.status === "ready" && <EmptyEntries />}
    </section>
  );
});

const ReviewQueueItem = memo(function ReviewQueueItem({ entry, selected, onSelect }: {
  entry: EvidenceEntryDTO;
  selected: boolean;
  onSelect: (entryId: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="queue-item"
        aria-pressed={selected}
        aria-controls="selected-entry"
        onClick={() => onSelect(entry.id)}
      >
        <span className="queue-title">{entry.criterionTitle ?? "No matching EB-1A criterion"}</span>
        {entry.managerAlert && <span className="criterion-note">Low confidence · Entry {entry.id.slice(-8)}</span>}
        <span className="queue-excerpt">{entry.achievementText}</span>
        <StatusBadge status={entry.status} />
      </button>
    </li>
  );
});

export const ReviewQueue = memo(function ReviewQueue({
  entries,
  loadState,
  onRetry,
  selectedId,
  onSelect,
}: EntryLoadProps & {
  entries: EvidenceEntryDTO[];
  selectedId: string | undefined;
  onSelect: (entryId: string) => void;
}) {
  return (
    <section className="panel queue-panel" aria-labelledby="queue-heading">
      <div className="panel-heading">
        <div className="heading-row">
          <h3 id="queue-heading">Review queue</h3>
          {loadState.status === "ready" && (
            <span className="entry-count">{entries.length} {entries.length === 1 ? "entry" : "entries"}</span>
          )}
        </div>
        <p>Select an evidence entry to review its match and supporting proof.</p>
      </div>
      <LoadFeedback loadState={loadState} onRetry={onRetry} />
      {entries.length ? (
        <ol className="queue-list">
          {entries.map((entry) => (
            <ReviewQueueItem key={entry.id} entry={entry} selected={entry.id === selectedId} onSelect={onSelect} />
          ))}
        </ol>
      ) : loadState.status === "ready" && <EmptyEntries manager />}
    </section>
  );
});
